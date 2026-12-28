import * as React from 'react'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group'
import { cva } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { DISCLOSURE_INDICATOR_SIZE, DISCLOSURE_INDICATOR_STROKE_PX } from '@/design-system/tokens/uiSize/icon-size'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'
import { useOwnFieldLabelId } from '@/design-system/components/Field/field-context'
import { usePick } from '@/design-system/hooks/use-pick'
import { useTruncated } from '@/design-system/hooks/use-truncated'
import { ToggleGroupItemUnderTooltip } from '@/design-system/lib/toggle-under-tooltip'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import { blockedProps, useFocusableDisabled } from '@/design-system/lib/focusable-disabled'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import {
  useScrollEdges,
  useScrollByPage,
  useRevealSelected,
  buildFadeMask,
  useHorizontalOverflowLabels,
  ARROW_BUTTON_WIDTH_CSS,
  OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS,
  OverflowScrollArrow,
  OverflowMenuTriggerButton,
  type HorizontalOverflowLabels,
} from '@/design-system/patterns/horizontal-overflow/horizontal-overflow'
import { sharedSizes } from '@/design-system/lib/in-step'
import { hasSlotContent } from '@/design-system/lib/slot-content'
import { formatCount } from '@/design-system/lib/format-count'
import { rovingGroup } from '@/design-system/lib/roving-group-entry'

// 三種 layout 的最外層都要:`min-w-0`(橫排裡)、`max-w-full`(直排靠一側時)瀏覽器才准這一排比自己的內容窄;
// 沒有的話跟標題放同一排時,換行的照最長的標籤排、捲動的照全部標籤排,整排凸出外層。
const CHIP_ROW_FITS = 'min-w-0 max-w-full'

// 「選到就露出來」(horizontal-overflow.spec.md):Chip 的項目與選中屬性。scroll / menu 兩模式共用,只差兩側箭頭預留寬。
const CHIP_REVEAL = { itemSelector: '[data-slot="chip"]', selectedAttribute: { name: 'data-state', value: 'on' }, sizesOf: sharedSizes } as const

/**
 * Chip — Material Design Chips(filter + assist 兩分支)
 *
 * filter(預設):基於 Radix ToggleGroup,多/單選 pill;必須在 <ChipGroup> 內使用。
 * assist(2026-09-02 加,AgentPanel 附件拍板消費):M3 assist chip 分支 —— 按鈕語意、
 * 無 toggle、無 selected 態(https://m3.material.io/components/chips/guidelines「Assist chips」);
 * 渲染 plain button,可獨立使用(不需 ChipGroup)。兩分支視覺同款(單一 cva;
 * assist 無 data-state 故 selected 樣式天然不生效),差異=結構分支(conditional rendering,
 * 非 cva variant — 對齊 cva-patterns「結構 variant 用 conditional rendering」)。
 *
 * ── 內部結構（鏡射 Button）──
 *   [startIcon?] [<span px-1>label</span>] [<span gap-1>badge? + endIcon?</span>]
 *
 * ── Size ──
 *   單一 size = h-field-sm（28/32 density-aware）
 *
 * ── State ──
 *   default   bg-surface border-border text-fg-secondary
 *   hover     border-border-hover text-foreground（對齊 Input / SegmentedControl）
 *   selected  bg-surface（不變） border-primary text-primary
 *   disabled  cursor-not-allowed text-fg-disabled
 *
 * ── 詳見 chip.spec.md ──
 */

// ── Chip item ────────────────────────────────────────────────────────────────

const chipVariants = cva(
  [
    'inline-flex items-center justify-center',
    // 最寬 = 所在容器(BL-146,2026-12-01):長標籤不撐破容器(訊息泡泡、窄欄),放不下的那段由標籤截斷(下方 Chip 的 labelRef)
    // `min-w-0`:單獨擺在一排裡時,瀏覽器才准它比標籤窄;沒有的話照整段字的寬排、凸出外層
    'min-w-0 max-w-full',
    'h-field-sm px-3 gap-1',
    'rounded-full border border-border',
    // 預設文字: text-fg-secondary (neutral-8) — 對齊 SegmentedControl / Tabs 未選狀態
    'bg-surface text-fg-secondary',
    'text-body leading-compact font-medium whitespace-nowrap',
    // 不寫 transition-colors:hover 的外框與字色一律瞬間(tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 由底色延伸到字色與外框,待辦總帳 L9 / N4(3))。
    // 選中的外框與字色跟 hover 是同一組 CSS 屬性 —— 過渡綁的是屬性,做不到「hover 瞬間、選中過渡」(滑鼠點選的當下
    // 指標就在 chip 上)→ 選中變色一併瞬間。選中切換保留過渡的例外只有勾選框 / 單選圓 / 開關(motion.spec.md「唯一的例外」)。
    'cursor-pointer select-none',
    // hover（未選）：border 加深一階 + 文字轉深，對齊 Input / SegmentedControl hover
    'hover:border-border-hover hover:text-foreground',
    // selected: 文字 + 邊框都用 primary base,底色維持 bg-surface 不變
    //   ── pill 風格 canonical 選中規則,跟 SegmentedControl 完全一致(SSOT = semantic.css「選中狀態」段):
    //      primary base 同時染文字和線條;底色不改 (不用 primary-subtle)。
    //   2026-07-06 原記 user 拍板(查無原話 —— 2026-12-19 改標 AI 推導,BL-269):持續選中 hover 階 → base —「瞬時弱、持續強」;
    //   hover 階專屬瞬時態(hover/預覽),持續選中站 base。
    'data-[state=on]:border-primary data-[state=on]:text-primary',
    // 選中之上的 hover = 同色相升 hover 階(2026-07-06 原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;Button pressed hover
    // data-[state=on]:hover:text-primary-hover 家族
    // 同一條)。原本靠 CSS 平手 source-order 讓選中「碰巧」贏過未選 hover(靜止無回饋)= 脆弱,
    // 顯式宣告一併解掉。
    'data-[state=on]:hover:border-primary-hover data-[state=on]:hover:text-primary-hover',
    // disabled：cursor-not-allowed + 鎖 hover 不變色
    // 不用 pointer-events-none（否則 cursor-not-allowed 不會顯示）
    'disabled:cursor-not-allowed disabled:text-fg-disabled',
    'disabled:hover:border-border disabled:hover:text-fg-disabled',
    // disabled × selected 疊加(2026-07-07 統一,AI 推導:原記 user 拍板,查無原話;M24 state > emphasis:disabled 全滅,
    // 選中的 primary 描邊/染字一併退場——原本只滅字不滅框 = 半滅,Checkbox checked+disabled 全滅同族)
    'data-[state=on]:disabled:border-border data-[state=on]:disabled:text-fg-disabled',
    'data-[state=on]:disabled:hover:border-border data-[state=on]:disabled:hover:text-fg-disabled',
  ]
)

interface ChipSlotProps {
  /** 左側 icon（LucideIcon），最多一個 */
  startIcon?: LucideIcon
  /** 右側 badge（通常是計數指示器）*/
  badge?: React.ReactNode
  /** 右側 icon（少見，通常是 ChevronDown 指示可展開）*/
  endIcon?: LucideIcon
}

export interface ChipFilterProps
  // 2026-07-14 dim-9 修:Omit 'asChild' — chip.spec.md 禁止事項明載「❌ 用 asChild——不支援」,
  // 且內部固定渲染 {icon}{label}{suffix} 多 children 結構,asChild(Radix Slot 要求單一
  // element child)會 runtime throw(CLAUDE.md 失敗記憶「asChild ? Slot : Native」條)。
  // 型別層 Omit 讓誤用在編譯期失敗,對齊 spec-vs-type 一致。
  extends Omit<React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item>, 'asChild'>,
    ChipSlotProps {
  /** filter(預設):Radix ToggleGroup item,必須在 ChipGroup 內。 */
  variant?: 'filter'
}

export interface ChipAssistProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    ChipSlotProps {
  /** assist:M3 assist chip — 按鈕語意、無 toggle、無 selected 態;可獨立使用。 */
  variant: 'assist'
  /**
   * 停用的原因(配 `disabled`;2026-12-04,BL-185;參數名同 Button / DropdownMenuItem)。給了原因的停用 chip 不轉原生 `disabled`:
   * Tab 停得到、按了不做事、滑過或聚焦出 Tooltip 說原因(標籤被截斷時:完整標籤一行、原因一行)、讀屏固定念原因(`aria-describedby`)。
   * 長相與原生停用相同(`data-disabled-focusable`,`styles/base.css` 的 `disabled:` 變體)。沒給原因照舊原生 `disabled`。
   * 規則:`ds-canonical/references/keyboard-model-canonical.md`「一串裡停用、但說明原因的項目:停得到」。
   */
  disabledReason?: string
}

export type ChipProps = ChipFilterProps | ChipAssistProps

const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  ({ className, startIcon: StartIcon, badge, endIcon: EndIcon, children, variant, ...props }, ref) => {
    const hasSuffix = hasSlotContent(badge) || EndIcon !== undefined
    // 長標籤(2026-12-01,BL-146):單行、放不下時截斷,截斷了才用 Tooltip 補全(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容」)。
    // 量測點 = 標籤 span、觸發點 = 整顆 chip(滑過與鍵盤聚焦都出)—— 同 Tag(tag.tsx:觸發≠量測元素時直接消費 useTruncated,
    // 不走 TruncatedText;patterns/element-anatomy/truncated-text.tsx 檔頭)。沒截斷時 open={false},畫面與行為不變。
    const { ref: labelRef, isTruncated } = useTruncated<HTMLSpanElement>()
    const reasonId = React.useId()
    // 停用但說明原因只有 assist 有(型別擋掉 filter);其餘停用的,握著焦點時焦點留著(lib/focusable-disabled.ts)
    const { disabledReason, ...chipProps } = props as Omit<ChipAssistProps, 'variant'>
    const explained = Boolean(props.disabled && disabledReason)
    const held = useFocusableDisabled({ ...chipProps, disabled: props.disabled && !explained }, ref)
    const inner = (
      <>
        {StartIcon && <StartIcon size={16} aria-hidden className="shrink-0" />}
        {hasSlotContent(children) && <span ref={labelRef} className="px-1 truncate min-w-0">{children}</span>}
        {hasSuffix && (
          <span className="inline-flex items-center gap-1">
            {badge}
            {/* 下拉箭頭同 Button(單一 h-field-sm → 10px、線粗同 16px 主圖示、跟字同色;button.spec.md「下拉箭頭的尺寸」,BL-043) */}
            {EndIcon && <EndIcon size={DISCLOSURE_INDICATOR_SIZE.sm} strokeWidth={DISCLOSURE_INDICATOR_STROKE_PX.sm} absoluteStrokeWidth aria-hidden />}
          </span>
        )}
      </>
    )
    // assist 分支:plain button(按鈕語意,無 toggle);selected 樣式因無 data-state 天然不生效。
    // 截斷才開的 Tooltip 恆包著(always-wrap,同 TruncatedText / Tag:切換 JSX 樹會讓量測的 span 換成新節點);沒截斷 open={false} 靜默
    const withTruncationTooltip = (chip: React.ReactElement) => (
      <Tooltip open={isTruncated ? undefined : false}>
        <TooltipTrigger asChild>{chip}</TooltipTrigger>
        <TooltipContent>{isTruncated ? children : null}</TooltipContent>
      </Tooltip>
    )
    if (variant === 'assist') {
      if (explained) {
        // 停用但說明原因:Tooltip 恆可開、內容 = 原因(截斷時先補完整標籤);擋觸發同 Button(lib/focusable-disabled.ts)
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className={cn(chipVariants(), className)}
                {...blockedProps(held)}
                data-disabled-focusable=""
                aria-describedby={[held['aria-describedby'], reasonId].filter(Boolean).join(' ')}
              >
                {inner}
                {/* 讀屏用的原因(hidden = display:none,不佔版面、不算進名稱;同 Button / SegmentedControl) */}
                <span id={reasonId} hidden>{disabledReason}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {isTruncated ? (
                <>
                  <span className="block">{children}</span>
                  <span className="block">{disabledReason}</span>
                </>
              ) : disabledReason}
            </TooltipContent>
          </Tooltip>
        )
      }
      return withTruncationTooltip(
        <button
          type="button"
          className={cn(chipVariants(), className)}
          {...held}
        >
          {inner}
        </button>
      )
    }
    // 項目丟掉 Tooltip 合併進來的 data-state,選中記號只認 Toggle 的 on / off(lib/toggle-under-tooltip.tsx;修前選中與未選同色)
    return withTruncationTooltip(
      <ToggleGroupItemUnderTooltip
        className={cn(chipVariants(), className)}
        {...(held as React.ComponentPropsWithRef<typeof ToggleGroupPrimitive.Item>)}
        // 「選到就露出來」認項目的記號(scroll / menu 模式的 useRevealSelected itemSelector;horizontal-overflow.spec.md)。
        // 寫在 props 展開**之後**:consumer 傳同名 data-slot 不得蓋掉它,否則置中靜默失效(2026-11-12 審查)。
        data-slot="chip"
      >
        {inner}
      </ToggleGroupItemUnderTooltip>
    )
  },
)
Chip.displayName = 'Chip'

// ── ChipGroup ────────────────────────────────────────────────────────────────

export type ChipGroupLayout = 'wrap' | 'scroll' | 'menu'

/** ChipGroup 溢出工具鈕(⌄ 與左右箭頭)的讀屏名稱 —— 與 Tabs `TabsListLabels` 同一份形狀(horizontal-overflow `HorizontalOverflowLabels`) */
export type ChipGroupLabels = HorizontalOverflowLabels

const CHIP_GROUP_DEFAULT_LABELS: ChipGroupLabels = {
  overflowMenu: (count) => `選項選單（共 ${formatCount(count)} 個）`, // i18n-allow: DS 預設(帶參數;labels prop / I18nProvider 可換)
  ...OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS,
}

export type ChipGroupProps = React.ComponentPropsWithoutRef<
  typeof ToggleGroupPrimitive.Root
> & {
  /** Overflow 處理模式。預設 `wrap`（塞不下換行）。詳見 chip.spec.md */
  layout?: ChipGroupLayout
  /**
   * scroll / menu 模式工具鈕的讀屏名稱(Partial,與 DS 預設合併;2026-11-29)。取值順序照 `lib/i18n/README.md`「Fallback chain」:
   * 這裡 → I18nProvider 的 `chip.scrollLeft` / `chip.scrollRight` → 預設「向左捲動」/「向右捲動」;
   * ⌄ 的 `overflowMenu(count)` 同一條路,provider 的 `chip.overflowMenu` 收函式(預設「選項選單（共 N 個）」)。
   */
  labels?: Partial<ChipGroupLabels>
}

type ChipGroupModeProps = React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Root> & { labels: ChipGroupLabels }

const ChipGroup = React.forwardRef<HTMLDivElement, ChipGroupProps>(
  ({ layout = 'wrap', className, children, labels: labelsProp, ...rest }, ref) => {
    // 群組不能用 <label for> 命名 → 放在 Field 裡時接 Field 的標籤;使用端自己給了名稱就不接(同 SegmentedControl / RadioGroup)
    const fieldLabelId = useOwnFieldLabelId()
    // 只照 layout 排:orientation 不往下傳,傳了 Radix 只認一軸的方向鍵(chip.spec.md「A11y 預設」)
    const props = { ...rest, ...rovingGroup(rest), orientation: undefined, 'aria-labelledby': rest['aria-labelledby'] ?? (rest['aria-label'] ? undefined : fieldLabelId) }
    // 只有 scroll / menu 有工具鈕;wrap 也照樣解析(hook 不能放在條件裡),不畫就不用
    const labels = useHorizontalOverflowLabels('chip', CHIP_GROUP_DEFAULT_LABELS, labelsProp)
    if (layout === 'scroll') {
      return (
        <ScrollChipGroup ref={ref} className={className} labels={labels} {...props}>
          {children}
        </ScrollChipGroup>
      )
    }
    if (layout === 'menu') {
      return (
        <MenuChipGroup ref={ref} className={className} labels={labels} {...props}>
          {children}
        </MenuChipGroup>
      )
    }
    // wrap（預設）
    return (
      <ToggleGroupPrimitive.Root
        ref={ref}
        className={cn('flex flex-wrap gap-2', CHIP_ROW_FITS, className)}
        {...props}
      >
        {children}
      </ToggleGroupPrimitive.Root>
    )
  }
)
ChipGroup.displayName = 'ChipGroup'

// ── Scroll / Menu modes ──
// Fade mask / arrows / menu trigger 全部從 horizontal-overflow pattern module 取用。
// 詳見 `patterns/horizontal-overflow/horizontal-overflow.spec.md`。
//
// Canonical 規則:所有 overflow affordance 一律是 Button text sm iconOnly,
// 不論在 Chip / Tab / Step / SegmentedControl。Chip menu trigger 曾經用
// chip-shape 圓形 button,已改回 text button 對齊 mental model。

// ── ScrollChipGroup ──────────────────────────────────────────────────────────

const ScrollChipGroup = React.forwardRef<
  HTMLDivElement,
  ChipGroupModeProps
>(({ className, children, labels, ...props }, ref) => {
  const { scrollRef, atStart, atEnd, canScroll } = useScrollEdges<HTMLDivElement>()
  const scrollByPage = useScrollByPage(scrollRef)
  useRevealSelected(scrollRef, { ...CHIP_REVEAL, reserveArrowWidth: ARROW_BUTTON_WIDTH_CSS })
  const maskImage = buildFadeMask({
    canScroll,
    atStart,
    atEnd,
    reserveArrowWidth: ARROW_BUTTON_WIDTH_CSS,
  })

  return (
    <div className={cn('relative', CHIP_ROW_FITS)}>
      <div
        ref={scrollRef}
        className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage, WebkitMaskImage: maskImage }}
      >
        <ToggleGroupPrimitive.Root
          ref={ref}
          className={cn('flex flex-nowrap gap-2 w-fit', className)}
          {...props}
        >
          {children}
        </ToggleGroupPrimitive.Root>
      </div>
      {!atStart && canScroll && (
        <OverflowScrollArrow direction="left" aria-label={labels.scrollLeft} onClick={() => scrollByPage('left')} />
      )}
      {!atEnd && canScroll && (
        <OverflowScrollArrow direction="right" aria-label={labels.scrollRight} onClick={() => scrollByPage('right')} />
      )}
    </div>
  )
})
ScrollChipGroup.displayName = 'ScrollChipGroup'

// ── MenuChipGroup ────────────────────────────────────────────────────────────
// Show-all navigator pattern:
//   - Menu 永遠顯示全部 chips:多選用 DropdownMenuCheckboxItem + checked、單選用 DropdownMenuItem + selected 反映 selection
//   - 點 menu item = toggle selection;捲到中央由 useRevealSelected 看選中狀態做(直接點 chip / 方向鍵同一條,
//     2026-11-11 前捲動只寫在這裡的選單處理程式 → 直接點同一個 chip 不捲,user 回報的不一致)
//   - 不用動態 overflow 計算,menu 內容穩定
//
// Menu trigger 使用 canonical `<OverflowMenuTriggerButton>`(= Button text sm iconOnly
// + ChevronDown),跟 Tabs menu trigger 完全同一套——overflow affordance 屬於工具層,
// 不該用 chip 自己的視覺語言(圓形 outlined)去渲染,否則 mental model 錯誤(使用者
// 會誤以為是第 N+1 個可選 chip)。
//
// 過去 Chip menu trigger 曾用 `chipVariants() + aspect-square + p-0` 做成圓形 pill,
// 已按 `horizontal-overflow.spec.md` 的 canonical 規則改回 text button。
//
// Fade mask 仍保留(reserveArrowWidth: 0),軟化內容硬邊。
//
// 捲動區撐到 ⌄(2026-12-17,BL-632 同族;scroll-area.spec.md「捲動區撐到邊界」):⌄ 緊接捲動區(外層不留 gap),
// 最後一顆 chip 到 ⌄ 的 8px(= chip 之間的 gap-2)放進捲動內容(ToggleGroup 尾端內距,只在 ⌄ 出現時)。
// 修前外層 gap-2 在捲動區外面 → 捲動中的 chip 在 ⌄ 左邊 8px 就被切掉;捲到底時最後一顆離 ⌄ 照舊 8px。
//
// 2026-11-11:原本的 local ref map + cloneElement 合併 ref(+ getElementRef)只為了選單選取後找 chip 去 scrollIntoView;
// 揭露搬進 horizontal-overflow 的 useRevealSelected(看項目上的選中屬性)之後不需要找元素,children 原樣渲染,consumer 的 ref 也不再被包一層。

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const MenuChipGroup = React.forwardRef<
  HTMLDivElement,
  ChipGroupModeProps
>(({ className, children, labels, ...props }, ref) => {
  const { scrollRef, atStart, atEnd, canScroll } = useScrollEdges<HTMLDivElement>()
  // 不用 useOverflowIndices:menu 永遠顯示全部,不需要動態 overflow 計算。
  useRevealSelected(scrollRef, { ...CHIP_REVEAL, reserveArrowWidth: 0 })

  const menuMaskImage = buildFadeMask({ canScroll, atStart, atEnd, reserveArrowWidth: 0 })

  const items = React.useMemo(
    () => flattenChildren(children).filter((child) => React.isValidElement(child)) as React.ReactElement[],
    [children]
  )

  // 整排停用:可見的 chip 由 Radix 群組停用;選單項在群組外、收不到,自己接(chip.spec.md「menu」段)
  const groupDisabled = props.disabled
  const groupType = (props as { type?: 'single' | 'multiple' }).type ?? 'single'
  const groupValue = (props as { value?: string | string[] }).value
  const groupOnValueChange = (
    props as { onValueChange?: (value: string | string[]) => void }
  ).onValueChange
  const pick = usePick<string | string[] | undefined>(groupValue, groupOnValueChange as (value?: string | string[]) => void)

  // code-quality-allow: long-function — helper fn 結構緊密,拆 sub-fn 會跨 fn 傳 state 反而複雜
  const isSelected = React.useCallback(
    (chipValue: string): boolean => {
      if (groupType === 'multiple') {
        return Array.isArray(groupValue) && groupValue.includes(chipValue)
      }
      return groupValue === chipValue
    },
    [groupType, groupValue]
  )

  // code-quality-allow: long-function — multi / single / none selection mode each has 事務性 branch,拆 fn 會跨 fn 傳 chipValue/index/groupOnValueChange state 反而難讀
  const toggleFromMenu = React.useCallback(
    (chipValue: string) => {
      if (!groupOnValueChange) {
        if (process.env.NODE_ENV !== 'production') {
          dsDevWarn(
            'chip-group/menu-layout-uncontrolled',
            '[ChipGroup] layout="menu" 需要 controlled 使用（請傳 value + onValueChange），否則 menu items 無法同步主 chip 選擇狀態。'
          )
        }
        return
      }
      if (groupType === 'multiple') {
        const current = (Array.isArray(groupValue) ? groupValue : []) as string[]
        const next = current.includes(chipValue)
          ? current.filter((v) => v !== chipValue)
          : [...current, chipValue]
        ;(groupOnValueChange as (v: string[]) => void)(next)
      } else {
        pick(chipValue) // 再點已選的不取消,也就沒有變
      }
      // 不在這裡捲:選中狀態一改,useRevealSelected 就把這顆 chip 置中(與直接點、方向鍵同一條)
    },
    [groupType, groupValue, groupOnValueChange, pick]
  )

  return (
    <div className={cn('flex items-center', CHIP_ROW_FITS)}>
      <div
        ref={scrollRef}
        className="flex-1 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: menuMaskImage, WebkitMaskImage: menuMaskImage }}
      >
        <ToggleGroupPrimitive.Root
          ref={ref}
          className={cn('flex flex-nowrap gap-2 w-fit', className)}
          {...props}
          {...(groupOnValueChange && { onValueChange: pick })}
          data-end-room={canScroll ? 'chip' : undefined}
        >
          {children}
        </ToggleGroupPrimitive.Root>
      </div>
      {canScroll && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <OverflowMenuTriggerButton
              aria-label={labels.overflowMenu(items.length)}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {items.map((chip) => {
              const chipProps = chip.props as { value?: string; children?: React.ReactNode; disabled?: boolean }
              const chipValue = chipProps.value
              if (typeof chipValue !== 'string') return null
              // 單選(type='single',預設)= 互斥選一 → DropdownMenuItem selected(選中底色、選了就關),同 Tabs 溢出選單;
              // 多選才用勾選項。依據 item-anatomy.spec.md 規則 B「選擇語意必須對應指示器視覺」(單選 in dropdown 禁方塊勾)
              // 與 checkbox.spec.md「選單裡」(d);2026-11-27 前單選也畫勾選框。
              if (groupType !== 'multiple') {
                return (
                  <DropdownMenuItem
                    key={chipValue}
                    selected={isSelected(chipValue)}
                    disabled={groupDisabled || chipProps.disabled}
                    onSelect={() => toggleFromMenu(chipValue)}
                  >
                    {chipProps.children}
                  </DropdownMenuItem>
                )
              }
              return (
                <DropdownMenuCheckboxItem
                  key={chipValue}
                  checked={isSelected(chipValue)}
                  disabled={groupDisabled || chipProps.disabled}
                  onCheckedChange={() => toggleFromMenu(chipValue)}
                >
                  {chipProps.children}
                </DropdownMenuCheckboxItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
})
MenuChipGroup.displayName = 'MenuChipGroup'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const chipMeta = {
  component: 'Chip',
  family: 3,
  // 2026-07-04 audit 填 Phase 2:Chip 單一視覺無 variant 軸(variants 留空為 intentional,非漏填)
  // 2026-09-02:filter/assist 為結構分支(行為換 plain button,視覺同款)— 非視覺 variant 軸,不入此表
  variants: {},
  sizes: {
    // 單一尺寸:h-field-sm(28/32 依 density)、icon 16、text-body、px-3(cva 真值)
    sm: { fieldHeight: 28, iconSize: 16, typography: 'body' },
  },
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'], // selected = data-[state=on](primary base,2026-07-06 起;AI 推導,BL-269);cva 無 active 樣式
  tokens: {
    bg: ['bg-surface'],
    fg: ['text-fg-disabled', 'text-fg-secondary', 'text-foreground', 'text-primary'],
    ring: ['--ring'],
  },
} as const

export { Chip, ChipGroup, chipVariants }
