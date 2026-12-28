/**
 * SplitButton — 一顆做主動作的鈕 + 一顆開選單的箭頭鈕,併成一組
 *
 * ── 定位 ──
 * 主鈕永遠做主動作(點了直接執行);只有箭頭那一半開選單,選單裡是同一件事的其他做法。
 * 四型:有字的 primary / secondary / tertiary,只有圖示的 text(`iconOnly`)。規則住 `split-button.spec.md`。
 *
 * ── 實作基礎 ──
 * 消費:兩半都是 `Button`(主鈕 = 有字或只有圖示的 Button;箭頭 = 只有圖示的 Button,圖示是 DS 下拉箭頭);
 *       箭頭外面包 `DropdownMenuTrigger`,選單是 `DropdownMenuContent`(定位、翻轉、鍵盤、焦點歸還都是它的)。
 * 對應 pattern:Button「Pill Layout」(Family 3)
 * 自建的只有兩件:接縫(交接處的圓角、間隔或共用框、滑過 / 聚焦 / 開著那一半往上疊)與「選單以整組為基準」的位移 / 最小寬。
 *
 * ── 消費的 SSOT ──
 * - components: [Button, ButtonGroupContext, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent]
 * - patterns: [action-bar]
 * - tokens: [DISCLOSURE_INDICATOR_SIZE, DISCLOSURE_INDICATOR_STROKE_PX, rounded-md(Button 外側), OVERLAY_SIDE_OFFSET(選單內建), groupAlignOffset]
 * - spec refs: [split-button.spec.md, button.spec.md「下拉箭頭的尺寸」「iconOnly 的邊界」, dropdown-menu.spec.md 寬度]
 */
// @story-baseline: packages/design-system/src/components/Button/button.anatomy.stories.tsx#ColorMatrix(兩半的顏色與狀態)+ packages/design-system/src/components/DropdownMenu/dropdown-menu.stories.tsx#Default(選單)
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { ChevronDown, type LucideIcon, type LucideProps } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, ButtonGroupContext } from '@/design-system/components/Button/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { useResolvedFieldSize } from '@/design-system/components/Field/field-context'
import { DISCLOSURE_INDICATOR_SIZE, DISCLOSURE_INDICATOR_STROKE_PX } from '@/design-system/tokens/uiSize/icon-size'
import { groupAlignOffset } from '@/design-system/tokens/elevation/overlay-geometry'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

export type SplitButtonSize = 'xs' | 'sm' | 'md' | 'lg'

/** 兩型共用的參數 */
interface SplitButtonBaseProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onClick' | 'children' | 'aria-label'> {
  /** 尺寸;不傳 = 跟所在 Field / 區域,再不然 md(同 Button) */
  size?: SplitButtonSize
  /** 主鈕的動作(只有主鈕觸發;箭頭只開選單) */
  onClick?: React.MouseEventHandler<HTMLButtonElement>
  /**
   * 箭頭鈕的名字(讀屏念、滑過的提示)。寫這組選單是什麼,例:「更多建立方式」「清單樣式」。
   * 不傳 = 字表 `split-button.more`(預設「更多選項」)。
   */
  menuLabel?: string
  /** 選單內容:`DropdownMenuItem` / `DropdownMenuSeparator` 等,跟 `DropdownMenuContent` 的 children 一樣 */
  menu: React.ReactNode
  /** 選單開關(受控);不傳 = 元件自己管 */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * 選單對齊整組的哪一邊:`start` = 起始邊(預設)、`end` = 結束邊。
   * 整組在標題列、工具列這類容器的右側時傳 `end`,選單才不會跑出容器(elevation.spec.md「擺放」第 2 條)。
   */
  align?: 'start' | 'end'
  /** 整組停用(兩半一起);兩半不分開停用 */
  disabled?: boolean
  /** 停用的原因(滑過任一半顯示、讀屏念;同 Button `disabledReason`) */
  disabledReason?: string
}

/** 有字:primary / secondary / tertiary */
export interface SplitButtonLabeledProps extends SplitButtonBaseProps {
  /** 外觀;不傳 = tertiary(同有字的 Button) */
  variant?: 'primary' | 'secondary' | 'tertiary'
  iconOnly?: false
  /** 主鈕左側圖示(描述主動作) */
  startIcon?: LucideIcon
  /** 主鈕的字 */
  children: React.ReactNode
  'aria-label'?: never
}

/** 只有圖示:text(工具列) */
export interface SplitButtonIconOnlyProps extends SplitButtonBaseProps {
  variant?: 'text'
  iconOnly: true
  /** 主鈕的圖示 */
  startIcon: LucideIcon
  /** 主鈕的名字(讀屏念、滑過的提示) */
  'aria-label': string
  children?: never
}

export type SplitButtonProps = SplitButtonLabeledProps | SplitButtonIconOnlyProps

// 箭頭 = DS 下拉箭頭(button.spec.md「下拉箭頭的尺寸」):盒 xs / sm / md 10、lg 12,線粗 = 旁邊主圖示的實畫線粗,色跟字。
// 交給 Button 的 startIcon:Button 傳進來的 size(主圖示 16 / 20)由這裡蓋成箭頭盒。
const makeDisclosureArrow = (size: SplitButtonSize): LucideIcon => {
  const Arrow = React.forwardRef<SVGSVGElement, Omit<LucideProps, 'ref'>>((props, ref) => (
    <ChevronDown {...props} ref={ref} size={DISCLOSURE_INDICATOR_SIZE[size]} strokeWidth={DISCLOSURE_INDICATOR_STROKE_PX[size]} absoluteStrokeWidth />
  ))
  Arrow.displayName = `SplitButtonArrow(${size})`
  return Arrow
}
const DISCLOSURE_ARROW: Record<SplitButtonSize, LucideIcon> = {
  xs: makeDisclosureArrow('xs'), sm: makeDisclosureArrow('sm'), md: makeDisclosureArrow('md'), lg: makeDisclosureArrow('lg'),
}

type SplitButtonVariant = NonNullable<SplitButtonProps['variant']>

/**
 * 兩半共用的疊放與焦點框(規則、對照與來源住 split-button.spec.md「四型的組成」往上疊、焦點框兩條):
 * - 往上疊:滑過 z-10 < 聚焦 / 選單開著 z-20 —— 滑過的那一半框四邊完整,而且蓋不到正在操作的那一半。停用的不往上疊(整組一起停用)。
 * - 焦點框往內畫:另一半緊貼著(淨空 0 < 4px),往外會壓在它上面(focus-canonical.md「問題二」);
 *   primary 的底色就是主色,藍線畫在上面看不見 → 用填色元素的白線。
 * - `not-data-pointer-focus`:滑鼠給的焦點不畫框、也不算聚焦(styles/base.css 焦點框那一段)。
 */
const halfClassName = (variant: SplitButtonVariant, disabled: boolean | undefined) => cn(
  'relative data-[state=open]:z-20 focus-visible:not-data-pointer-focus:z-20',
  !disabled && 'hover:z-10',
  variant === 'primary'
    ? 'focus-visible:not-data-pointer-focus:focus-ring-inset-emphasis'
    : 'focus-visible:not-data-pointer-focus:focus-ring-inset',
)
/**
 * secondary / tertiary 的主鈕:交接處那一條框兩半共用、只畫一次 —— 深色的框是半透明,兩條疊在一起會比外框亮。
 * 那一條是箭頭鈕的左框,主鈕自己不畫右框;滑過主鈕時,主鈕把自己的框色(「border-inherit」,按住時跟著變)補畫在那一條上面。
 * 用補畫的線,不用「疊 1px + 滑過才長出右框」:主鈕有最小寬(Button `min-w-*`),短字時多一條框會讓箭頭鈕跳 1px;
 * 也不用 `clip-path` 裁掉重疊:字寬常是小數,裁切不對齊像素、會漏出一截(2026-12-22 實量:外框 85、接縫 96–111)。
 */
const sharedEdgeClassName = (disabled: boolean | undefined) => cn(
  'border-e-0',
  !disabled && 'hover:after:absolute hover:after:-inset-y-px hover:after:start-full hover:after:border-s hover:after:border-inherit',
)

/** 選單以整組為基準:箭頭鈕離整組左緣多遠(對齊起始邊時選單往回移這麼多,`groupAlignOffset`)、整組多寬(選單最窄 = 它)。 */
interface GroupGeometry { triggerInset: number; width: number }

function useGroupGeometry(group: React.RefObject<HTMLDivElement | null>, trigger: React.RefObject<HTMLButtonElement | null>) {
  const [geometry, setGeometry] = React.useState<GroupGeometry | null>(null)
  useLayoutEffect(() => {
    const root = group.current
    if (!root) return
    const read = () => {
      const arrow = trigger.current
      if (!arrow) return
      // 量版面盒、不量畫面盒:在 Dialog / Popover 的進場縮放中掛上時,畫面盒是縮小後的值,縮放結束也不會重量(lib/layout-box.ts)
      const { width } = layoutBorderBox(root)
      // 選單(DS 預設 align = start)先貼箭頭鈕的左緣,再往回移到整組的左緣;箭頭鈕在整組最右,距離 = 整組寬 − 箭頭鈕寬
      const next = { triggerInset: Math.round(width - layoutBorderBox(arrow).width), width: Math.round(width) }
      setGeometry((prev) => (prev && prev.triggerInset === next.triggerInset && prev.width === next.width ? prev : next))
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(read)
    observer.observe(root)
    return () => observer.disconnect()
  }, [group, trigger])
  return geometry
}

const HUG = { width: 'hug' } as const

const SplitButton = React.forwardRef<HTMLDivElement, SplitButtonProps>((props, ref) => {
  const {
    variant: variantProp, size, iconOnly = false, startIcon, children, onClick, menuLabel, menu, align,
    open, defaultOpen, onOpenChange, disabled, disabledReason, className, 'aria-label': ariaLabel, ...rest
  } = props
  const { t } = useI18n()
  const resolvedSize = useResolvedFieldSize<SplitButtonSize>(size, 'md')
  const variant = iconOnly ? 'text' : (variantProp ?? 'tertiary')
  const arrowLabel = menuLabel ?? t('split-button', 'more', '更多選項')

  // 直排 ButtonGroup 注入「撐滿」:整組撐滿、主鈕吃剩下的寬(再窄也不小於自己的內容,button.spec.md「橫排裡不被擠」),箭頭照舊;兩半自己不讀這個 context
  const groupCtx = React.useContext(ButtonGroupContext)
  const fill = groupCtx.width === 'fill'

  const groupRef = React.useRef<HTMLDivElement | null>(null)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const setGroupRef = useComposedRefs<HTMLDivElement>(groupRef, ref)
  const geometry = useGroupGeometry(groupRef, triggerRef)

  // 只有圖示的箭頭鈕:寬 = 箭頭寬、高 = 按鈕高、沒有內距(split-button.spec.md「四型的組成」);
  // 左右的透明框也拿掉 —— 留著會吃掉 2px,箭頭就比按鈕的內容盒寬
  const textArrowStyle: React.CSSProperties | undefined = variant === 'text'
    ? { width: DISCLOSURE_INDICATOR_SIZE[resolvedSize], aspectRatio: 'auto', borderInlineWidth: 0 }
    : undefined

  return (
    <DropdownMenu open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <ButtonGroupContext.Provider value={HUG}>
        <div
          ref={setGroupRef}
          data-split-button=""
          data-variant={variant}
          className={cn(
            // isolate:往上疊的 z-index 只在組內比,不跟頁面其他東西搶
            'isolate items-center',
            // 寬 = 兩半的寬:放進直向排列的容器也不被撐開(選單最窄跟著整組寬);直排 ButtonGroup 注入撐滿時才撐滿
            fill ? 'flex w-full' : 'inline-flex w-fit',
            // primary:兩半之間空 1px(露出底色當分隔);其餘三型貼齊
            variant === 'primary' && 'gap-px',
            className,
          )}
          {...rest}
        >
          {iconOnly ? (
            <Button
              size={resolvedSize}
              variant="text"
              iconOnly
              startIcon={startIcon}
              aria-label={ariaLabel}
              onClick={onClick}
              disabled={disabled}
              disabledReason={disabledReason}
              className={cn('rounded-e-none', halfClassName(variant, disabled))}
            />
          ) : (
            <Button
              size={resolvedSize}
              variant={variant as 'primary' | 'secondary' | 'tertiary'}
              startIcon={startIcon}
              onClick={onClick}
              disabled={disabled}
              disabledReason={disabledReason}
              className={cn(
                'rounded-e-none',
                halfClassName(variant, disabled),
                variant !== 'primary' && sharedEdgeClassName(disabled),
                fill && 'grow',
              )}
            >
              {children}
            </Button>
          )}
          <DropdownMenuTrigger asChild>
            <Button
              ref={triggerRef}
              size={resolvedSize}
              variant={variant}
              iconOnly
              startIcon={DISCLOSURE_ARROW[resolvedSize]}
              aria-label={arrowLabel}
              disabled={disabled}
              disabledReason={disabledReason}
              style={textArrowStyle}
              className={cn('rounded-s-none', halfClassName(variant, disabled))}
            />
          </DropdownMenuTrigger>
        </div>
      </ButtonGroupContext.Provider>
      {/* 選單以整組為基準:下方、對齊整組的 `align` 那一邊(箭頭鈕就在整組的結束邊,`end` 不用位移;side / 間距 8 / 翻轉照 DropdownMenuContent);
          最窄 = max(180, 整組寬),內容長再變寬(dropdown-menu.spec.md 寬度那條,基準換成整組) */}
      <DropdownMenuContent align={align} alignOffset={groupAlignOffset(align === 'end' ? 0 : geometry?.triggerInset ?? 0)} minWidth={geometry?.width}>
        {menu}
      </DropdownMenuContent>
    </DropdownMenu>
  )
})
SplitButton.displayName = 'SplitButton'

/** Story Auto-Compile meta(keys 對齊 split-button.spec.md frontmatter) */
export const splitButtonMeta = {
  component: 'SplitButton',
  family: 3, // Pill Layout
  variants: {
    primary: { purpose: '頁面或區塊唯一的主要動作,有幾種同類的其他做法' },
    secondary: { purpose: '正負選項並存時的正面選項,有幾種同類的其他做法' },
    tertiary: { purpose: '有字的預設:一般輔助動作' },
    text: { purpose: '只有圖示(iconOnly):工具列裡的格式工具' },
  },
  sizes: {
    xs: { fieldHeight: 24, iconSize: 16, typography: 'caption' },
    sm: { fieldHeight: 28, iconSize: 16, typography: 'body' },
    md: { fieldHeight: 32, iconSize: 16, typography: 'body' },
    lg: { fieldHeight: 36, iconSize: 20, typography: 'body-lg' },
  },
  states: ['default', 'hover', 'open', 'focus-visible', 'disabled'],
  tokens: { bg: [], fg: [], ring: [] }, // 兩半都是 Button,顏色與焦點框全由 Button 出(見 buttonMeta)
} as const

export { SplitButton }
