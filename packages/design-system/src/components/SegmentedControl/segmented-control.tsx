import * as React from 'react'
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group'
import { cva } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useOwnFieldLabelId, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode } from '@/design-system/components/Field/field-context'
import { ReportSelectedItemText, SelectedItemText, useShowsSelectedText } from '@/design-system/components/SelectionControl/selected-item-text'
import { FieldValueDisplay } from '@/design-system/components/Field/field-value-display'
import type { SizingMode } from '@/design-system/components/Field/field-types'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { ToggleGroupItemUnderTooltip } from '@/design-system/lib/toggle-under-tooltip'
import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import { ToolbarRadiosContext } from '@/design-system/lib/toolbar-radios-context'
import { hasSlotContent } from '@/design-system/lib/slot-content'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { useFormReset } from '@/design-system/hooks/use-form-reset'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { rovingGroup } from '@/design-system/lib/roving-group-entry'
import { useFocusableDisabled } from '@/design-system/lib/focusable-disabled'

/**
 * SegmentedControl — 互斥多選一的 value 選擇器
 *
 * 基於 Radix ToggleGroup（寫死 type="single"），橋接設計系統 token。
 * 內部 item 結構鏡射 Button，但兩者型別獨立。
 *
 * ── 定位 ──
 *   互斥多選一的 compact control；選值可驅動下方內容變化（ViewSwitcher 合法——
 *   「切 value 不能切 view」是錯的二分法，spec「定位」段）。塞得進 Field，Tabs 不行。
 *   與 Tabs 分界看規模 / 結構角色（spec「與 Tabs 的分界」段）；單一 on/off → Button pressed；>5 個選項 → Select。
 *
 * ── Size（對齊 field-height / Button 系列）──
 *   xs   h-field-xs（24 固定）
 *   sm   h-field-sm（28/32）
 *   md   h-field-md（32/36）★ 預設（跟 Button / Input / 所有 field-height 系列一致）
 *   lg   h-field-lg（36/40）
 *
 * ── width(寬度模式;2026-11-15 前叫 fullWidth,已移除)──
 *   'hug'  ★ 預設，item 寬度由內容決定（hug content）
 *   'fill' SegmentedControl 撐滿父容器寬度，所有 item 等分
 *
 * ── Item 結構 ──
 *   [startIcon?] [<span px-1>label</span>] [<span gap-1>suffix?</span>]
 *   suffix 目前只支援 badge；endIcon 為保留 slot、未開放
 *
 * ── iconOnly（group-level）──
 *   整組同時 icon-only 或全帶 label，不可混搭。
 */

type SegmentedControlSize = 'xs' | 'sm' | 'md' | 'lg'

interface SegmentedControlContextValue {
  size: SegmentedControlSize
  width: SizingMode
  iconOnly: boolean
  disabled: boolean
}

const SegmentedControlContext = React.createContext<SegmentedControlContextValue>({
  size: 'md',
  width: 'hug',
  iconOnly: false,
  disabled: false,
})

// ── Root ──
const segmentedControlVariants = cva(
  // seam-row / seam-cell:兩項共用的那條線,深色跟外框同色(segmented-control.spec.md「Item 連體手法」;樣式 → styles/base.css)
  'seam-row flex items-stretch rounded-md',
  {
    variants: {
      width: {
        fill: 'w-full',
        hug: 'w-fit',
      },
    },
    defaultVariants: {
      width: 'hug',
    },
  }
)

export interface SegmentedControlProps
  extends Omit<
      React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Root>,
      'type' | 'defaultValue' | 'value' | 'onValueChange'
    > {
  size?: SegmentedControlSize
  /**
   * 寬度模式:`'hug'`(預設)各 item 由內容決定 / `'fill'` 撐滿父容器,所有 item 等分。
   * 全 DS 的「撐滿 / 跟內容」只用 `width`(`ds-canonical/references/props-naming.md`「尺寸參數」;user 2026-11-11「尺寸:甲」)。
   */
  width?: SizingMode
  iconOnly?: boolean
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}

const SegmentedControl = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Root>,
  SegmentedControlProps
>(
  (
    {
      className,
      size: sizeProp,
      width = 'hug',
      iconOnly = false,
      disabled,
      children,
      value,
      defaultValue,
      onValueChange,
      ...props
    },
    ref
  ) => {
    // Field 內自動讀 size + disabled,跟 Button 同機制(SSOT resolver hook)
    const resolvedSize = useResolvedFieldSize<SegmentedControlSize>(sizeProp, 'md')  // SSOT:統一 size resolution(原散落 ?? fieldCtx?.size ?? 'md')
    const resolvedDisabled = useResolvedFieldDisabled(disabled)
    // radiogroup 不能用 <label for> 命名 → 接 Field 的標籤;使用端自己給了名稱就不接(field-context.ts `useOwnFieldLabelId`)
    const fieldLabelId = useOwnFieldLabelId()
    const labelledBy = props['aria-labelledby'] ?? (props['aria-label'] ? undefined : fieldLabelId)

    // 2026-07-04:恆 controlled mirror(見下方 onValueChange 註解)— uncontrolled consumer 的
    // defaultValue 收進 internal state,Radix 永遠拿 controlled value → deselect 空值可攔。
    // '' = controlled 無選取(恆 controlled 從 mount 起,避免 un→controlled 切換),不通知使用端
    const [resolvedValue, setResolvedValue, putBack] = useControllable<string>({ value, defaultValue: defaultValue ?? '', onChange: (v) => { if (v) onValueChange?.(v) } })
    const innerRef = React.useRef<HTMLDivElement | null>(null)

    // Memoize provider value(2026-04-22 D3 perf audit):避免每次父 render 重建 4-field object
    // 讓 children SegmentedControlItem 不必要 re-render
    const ctxValue = React.useMemo(
      () => ({ size: resolvedSize, width, iconOnly, disabled: resolvedDisabled }),
      [resolvedSize, width, iconOnly, resolvedDisabled],
    )
    // 放在工具列裡(role="toolbar";Toolbar、Calendar 工具列):每一項改當工具列的控件 —— 停點與 ← → 歸工具列、↑ ↓ 在組裡繞,
    // 自己的停點全部交出來:外框不停(`tabIndex: undefined` 蓋掉 Radix 給的 0)、每一項先 -1(下面 SegmentedControlButton)(W3C APG Toolbar 範例的 radio group,
    // https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/;spec「Keyboard 行為」在工具列裡那條、keyboard-model-canonical.md「工具列」)。
    // 不用 `rovingFocus={false}`:工具列會在「整條一站」與「每顆一站」之間換,Radix 開關 roving 畫的結構不同,一換整組重掛、焦點掉到頁面
    const toolbarRole = React.useContext(ToolbarRadiosContext)

    // 純顯示 / 唯讀的欄位裡只顯示選中的文字(segmented-control.spec.md「狀態」)
    const mode = useResolvedFieldMode({ mode: undefined, disabled })
    useFormReset(innerRef, value !== undefined ? null : () => { putBack(defaultValue ?? '') }, mode)
    const setRef = useComposedRefs<HTMLDivElement>(innerRef, ref)
    if (mode === 'view' || mode === 'readonly') {
      // 直接寫的選項從 children 就讀得到字;包在產品自己的元件裡的由選項自己交上來(SelectedItemText)
      const own = flattenChildren(children).find((child): child is React.ReactElement<SegmentedControlItemProps> =>
        React.isValidElement<SegmentedControlItemProps>(child) && child.type === SegmentedControlItem && child.props.value === resolvedValue)
      const ownText = own ? segmentText(own.props) : null
      return (
        <FieldValueDisplay mode={mode} size={resolvedSize === 'xs' ? 'sm' : resolvedSize} aria-label={props['aria-label']} aria-labelledby={labelledBy} id={props.id}
          text={resolvedValue ? ownText ?? <SelectedItemText selected={resolvedValue}>{children}</SelectedItemText> : null} className={className} ref={ref as React.Ref<HTMLDivElement>} />
      )
    }

    return (
      <SegmentedControlContext.Provider value={ctxValue}>
        <ToggleGroupPrimitive.Root
          ref={setRef}
          type="single"
          value={resolvedValue}
          onValueChange={(v) => {
            // Radix 的 single ToggleGroup 允許 deselect（返回空字串）
            // SegmentedControl 是 radio 語意，不允許空值——忽略 deselect。
            // 2026-07-04 修:原 uncontrolled(只傳 defaultValue)時 Radix 內部 state 直通,
            // 點已選中項照樣 deselect 成空值(spec:236「恆有一值」失守)→ wrapper 恆 controlled
            // (值由這一層記),空字串一律不進 state 也不呼叫 consumer callback。
            if (!v) return
            setResolvedValue(v)
          }}
          disabled={resolvedDisabled}
          data-toolbar-radios={toolbarRole === 'toolbar' ? '' : toolbarRole ?? undefined}
          {...(toolbarRole === 'toolbar' ? { tabIndex: undefined } : {})}
          className={cn(segmentedControlVariants({ width }), className)}
          {...props}
          {...rovingGroup(props)}
          orientation={undefined} // 只有橫的:傳了 Radix 只認一軸的方向鍵(segmented-control.spec.md「A11y 預設」)
          aria-labelledby={labelledBy}
        >
          {children}
        </ToggleGroupPrimitive.Root>
      </SegmentedControlContext.Provider>
    )
  }
)
SegmentedControl.displayName = 'SegmentedControl'

// ── Item ──

/**
 * Icon-only base:`aspect-square + p-0 + flex-center`。
 * 0 magic-number、0 公式、0 border-deduction;flex centering(已在 itemVariants base)
 * 自動將 SVG 視覺置中,任何 size / icon 都自然正方形。
 *
 * 對齊 `Button.tsx` 的 `ICON_ONLY_BASE`(2026-04-25 從 padding-formula 派改 padding-free)。
 * Rule-of-3:目前 2 處 consumer(Button + SegmentedControl),尚未抽 utility/token;
 * 第 3 個 host 加入時抽到 `packages/design-system/src/utils/`。
 *
 * 舊公式 `(field-height - icon)/2` 沒扣 border 2px,造成 SegmentedControl item 從
 * 設計 spec「自然正方形」漂移為 34×32 長方形(2026-04-25 audit 發現)。
 */
const ICON_ONLY_BASE = 'aspect-square p-0 min-w-0 gap-0'

const itemVariants = cva(
  [
    'seam-cell relative inline-flex items-center justify-center',
    'whitespace-nowrap font-medium',
    'border border-border bg-surface text-fg-secondary',
    // 不寫 transition-colors:hover 的外框與字色一律瞬間(tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 由底色延伸到字色與外框,待辦總帳 L9 / N4(3))。
    // 選中的外框與字色跟 hover 是同一組 CSS 屬性,滑鼠點選時指標必在項目上 → 選中變色一併瞬間(與 Chip 同一處理)。
    'cursor-pointer select-none',
    'focus-visible:z-20',
    // disabled：cursor-not-allowed + 鎖住 hover 色（不用 pointer-events-none，否則 cursor 無法變）
    // button[disabled] 本身擋 click，不需靠 pointer-events: none
    'disabled:cursor-not-allowed disabled:text-fg-disabled',
    'disabled:hover:text-fg-disabled disabled:hover:border-border',
    // 有原因的停用項(`disabledReason`,BL-096):不是原生 disabled(要停得到、收得到滑過),長相照上兩行 —— 同一組值掛在 aria-disabled 上
    'aria-disabled:cursor-not-allowed aria-disabled:text-fg-disabled',
    'aria-disabled:hover:text-fg-disabled aria-disabled:hover:border-border',
    // hover（未選）：border 加深一階 + 文字轉深，對齊 Input / Chip hover
    'hover:text-foreground hover:border-border-hover hover:z-[5]',
    // selected: 文字 + 邊框都用 primary base,底色維持 bg-surface 不變 (跟 Chip 一致)
    //   ── 這是 pill 風格元件 (Chip / SegmentedControl) 的 canonical 選中規則(SSOT = semantic.css「選中狀態」段):
    //      primary base 同時染文字和線條;底色不改 (不用 primary-subtle)。
    //      2026-07-06 原記 user 拍板(查無原話 —— 2026-12-19 改標 AI 推導,BL-269):持續選中 hover 階 → base(三家世界級「瞬時弱、持續強」實錘)。
    //      Tabs 是 underline 風格,規則不同 (文字 foreground + 底線 primary)。
    //   z-10 讓 border 浮在相鄰 item 之上
    'data-[state=on]:text-primary data-[state=on]:border-primary data-[state=on]:z-10',
    // 選中之上的 hover = 同色相升 hover 階(2026-07-06 原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;Button pressed hover 家族;
    // 跟 Chip 一致,顯式宣告解掉 CSS 平手 source-order 脆弱性)
    'data-[state=on]:hover:text-primary-hover data-[state=on]:hover:border-primary-hover',
    // disabled × selected 疊加(2026-07-07 統一,AI 推導:原記 user 拍板,查無原話;M24 disabled 全滅,同 Chip)
    'data-[state=on]:disabled:border-border data-[state=on]:disabled:text-fg-disabled',
    'data-[state=on]:disabled:hover:border-border data-[state=on]:disabled:hover:text-fg-disabled',
    // 有原因的停用項不是原生 disabled(見上方 aria-disabled 那兩行),同一組值再掛一次;少了這兩行,停用又選中的那一項仍是 primary、滑過還升一階
    'data-[state=on]:aria-disabled:border-border data-[state=on]:aria-disabled:text-fg-disabled',
    'data-[state=on]:aria-disabled:hover:border-border data-[state=on]:aria-disabled:hover:text-fg-disabled',
    // item 連體：除第一個外，-ml-px 讓相鄰 border 重疊
    'first:rounded-l-md last:rounded-r-md',
    '[&:not(:first-child)]:-ml-px',
  ],
  {
    variants: {
      size: {
        xs: 'h-field-xs px-2 text-caption leading-compact gap-0',
        sm: 'h-field-sm px-3 text-body leading-compact gap-1',
        md: 'h-field-md px-3 text-body leading-compact gap-1',
        lg: 'h-field-lg px-3 text-body-lg leading-compact gap-1',
      },
      // 群組 width="fill" 時每個 item 等分(segmented-control.spec.md「寬度模式」:撐滿必等分)
      width: {
        fill: 'flex-1 min-w-0',
        hug: '',
      },
    },
    defaultVariants: {
      size: 'md',
      width: 'hug',
    },
  }
)

// iconOnly 是 group-level 決策（由 <SegmentedControl iconOnly> 控制），
// 不是 per-item 決策，所以 Item 型別不用 discriminated union 強制 iconOnly。
// 但當 group iconOnly = true 時，每個 item 必須提供 startIcon + aria-label——
// 這是語意契約，在 render 階段檢查並在 dev mode 發出警告（TS 層做不到這層檢查）。
export interface SegmentedControlItemProps
  // asChild Omit(2026-07-18 決策2):item 固定渲染 [startIcon?, <span>{children}</span>, badge?]
  // 多節點陣列 → Radix Slot React.Children.only 恆 crash。children(label)保留合法。對齊 Chip 收窄。
  extends Omit<React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item>, 'asChild'> {
  /** 左側 icon（LucideIcon）。group iconOnly = true 時必填。 */
  startIcon?: LucideIcon
  /** 右側 suffix badge（通常是計數指示器）。group iconOnly = true 時會被忽略。 */
  badge?: React.ReactNode
  /**
   * 無障礙名稱。帶 label 時可選（label 已傳達語意），
   * 但 group iconOnly = true 時必填——同時驅動 screen reader 和自動 tooltip。
   */
  'aria-label'?: string
  /**
   * 停用時說明「為什麼還不能用」的一句話(只在 `disabled` 時生效;整組 `disabled` 時不生效)。給了原因的停用項:方向鍵停得到、
   * Enter / 空白 / 點擊不切換(值不變)、滑過與聚焦出 Tooltip(預設上方,不蓋相鄰選項)、讀屏固定念原因(`aria-disabled` + 常駐 `aria-describedby`);
   * 原因不寫進項目裡。沒給原因的停用項照舊交給 Radix(方向鍵跳過)。停用項仍不得是目前的值。
   * 參數名沿用 DropdownMenu 的 `disabled` + `disabledReason`(segmented-control.spec.md「狀態 › disabled」;BL-096)。
   */
  disabledReason?: string
  children?: React.ReactNode
}

// ── 停用原因(BL-096;規則 segmented-control.spec.md「狀態 › disabled」,同 DropdownMenu「停用項的原因」)──
// 不交給 Radix 的 `disabled`:ToggleGroupItem 把它變成 RovingFocusGroup.Item `focusable: !disabled`(方向鍵跳過)+ 原生 disabled(收不到滑過,Tooltip 出不來)。
// 改由本層掛 `aria-disabled` + `data-disabled`(Radix Toggle 的預設值寫在 props 前面,props 蓋得掉)並擋住選取:Radix Toggle 的
// onClick = composeEventHandlers(props.onClick, 切換),Enter / 空白也經 click;onClick 先 preventDefault 就不切換、onValueChange 不跑。
// W3C APG 工具列「in circumstances where discoverability of a function is crucial, it may be helpful if disabled controls are focusable」
// (https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/);Primer SegmentedControlButton「Applies `aria-disabled` to the button. This will disable certain
// functionality, such as `onClick` events.」(https://github.com/primer/react/blob/main/packages/react/src/SegmentedControl/SegmentedControlButton.tsx)。
// 原因文字一份兩用:Tooltip 內容 + 項目裡的隱藏節點給 aria-describedby(Radix Tooltip 只在開著時才掛描述,讀屏不能靠它)。
// consumer 自己傳的 onClick / aria-describedby 照留(接在 DS 的前面 / 合併 id),不被蓋掉。
const blockExplainedSelect = (event: React.MouseEvent) => { event.preventDefault() }

const SegmentedControlButton = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Item>,
  SegmentedControlItemProps
>(({ className, startIcon: StartIcon, badge, children, 'aria-label': ariaLabel, disabled, disabledReason, onClick, 'aria-describedby': describedByProp, ...restProps }, ref) => {
  const { size, width, iconOnly: groupIconOnly, disabled: groupDisabled } = React.useContext(SegmentedControlContext)
  // 在工具列裡:停點由工具列給(先全部 -1,工具列的宿主挑一顆改 0);不在工具列裡由 Radix roving 管,連 tabIndex 這個鍵都不帶 ——
  // 帶 `tabIndex: undefined` 會在 Radix Slot 合併時蓋掉 roving 給的 -1(子元件的 props 後蓋),每一項都變成 Tab 停點
  const inToolbar = React.useContext(ToolbarRadiosContext) === 'toolbar'
  const toolbarTabIndex = inToolbar ? { tabIndex: -1 } : {}
  const reasonId = React.useId()
  // 有原因的停用項:這一項停用、給了原因、整組沒停用(整組停用沒有原因可說,照舊全組跳過)
  const explained = Boolean(disabled && disabledReason && !groupDisabled)
  // 停著的這一項被停用:焦點留著、方向鍵照樣往兩邊走;說明原因的多包一層提示、整顆重新掛上,也接回來(lib/focusable-disabled.ts)
  const held = useFocusableDisabled({
    ...toolbarTabIndex,
    ...restProps,
    disabled: disabled && !explained,
    onClick: explained ? (event: React.MouseEvent<HTMLButtonElement>) => { onClick?.(event); blockExplainedSelect(event) } : onClick,
  }, ref)
  // 2026-05-18 改 per user 指出沒機械化導致偏移、並要求做完(對齊 Button xs / uiSize Icon Tier):
  // 原 xs=14 跟 Button xs=16 不一致,xs/sm/md 統一 16 對齊 uiSize.spec.md(xs/sm/md→16, lg→20)。
  // 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反 7+ 重複 ternary)
  // 2026-05-31 #14:ICON_SIZE 只有 sm/md/lg key,size='xs' 會落 undefined → 對齊上方註解「xs/sm/md 統一 16」讓 xs 取 sm(16px)。
  const iconSize = size === 'xs' ? ICON_SIZE.sm : ICON_SIZE[size as 'sm' | 'md' | 'lg']
  const hasSuffix = hasSlotContent(badge)

  // Dev-mode 語意契約檢查：group iconOnly = true 時，item 必須有 startIcon + aria-label
  if (process.env.NODE_ENV !== 'production' && groupIconOnly) {
    if (!StartIcon) {
      dsDevWarn(
        'segmented-control/icon-only-item-missing-icon',
        '[SegmentedControl] iconOnly 群組內的 item 必須提供 startIcon。'
      )
    }
    if (!ariaLabel) {
      dsDevWarn(
        'segmented-control/icon-only-item-missing-label',
        '[SegmentedControl] iconOnly 群組內的 item 必須提供 aria-label（作為無障礙名稱與自動 tooltip 來源）。'
      )
    }
  }

  const effectiveIconOnly = groupIconOnly

  // 項目丟掉 Tooltip 合併進來的 data-state(純圖示款恆包 Tooltip):選中記號只認 Toggle 的 on / off(lib/toggle-under-tooltip.tsx;
  // 修前純圖示款選中那顆是 data-state="closed"、字色同未選)
  const itemEl = (
    <ToggleGroupItemUnderTooltip
      className={cn(
        itemVariants({ size, width }),
        effectiveIconOnly && ICON_ONLY_BASE,
        className,
      )}
      aria-label={ariaLabel}
      {...held}
      aria-describedby={explained ? (describedByProp ? `${describedByProp} ${reasonId}` : reasonId) : describedByProp}
      {...(explained ? { 'aria-disabled': true, 'data-disabled': '' } : {})}
    >
      {StartIcon && <StartIcon size={iconSize} aria-hidden />}
      {!effectiveIconOnly && hasSlotContent(children) && <span className="px-1">{children}</span>}
      {/* suffix wrapper：即使目前只有 badge，wrapper 從第一天就存在，
          未來若開放 endIcon，直接加入此 span 內 gap-1 自動生效 */}
      {hasSuffix && !effectiveIconOnly && (
        <span className="inline-flex items-center gap-1">{badge}</span>
      )}
      {/* 讀屏用的原因(aria-describedby 指向它):放在項目裡面而不是旁邊 —— 旁邊多一個節點,最後一項就不再是 :last-child(右圓角掉了);
          hidden = display:none,不佔版面、不算進項目自己的名稱 */}
      {explained && <span id={reasonId} hidden>{disabledReason}</span>}
    </ToggleGroupItemUnderTooltip>
  )

  // 有原因的停用項:Tooltip 說原因(預設上方 —— 分段是橫排,上下不蓋相鄰選項;選單直排才改側邊)+ 讀屏用的隱藏原因。
  // 只有圖示時,圖示鈕的名稱本來就只在 Tooltip 裡(spec「iconOnly」),同一顆 Tooltip 先寫名稱、下一行寫原因,兩件都不能少【AI 推導,research-158 BL-096 第 10 條】。
  if (explained) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{itemEl}</TooltipTrigger>
        <TooltipContent>
          {effectiveIconOnly && typeof ariaLabel === 'string' ? (
            <>
              <span className="block">{ariaLabel}</span>
              <span className="block">{disabledReason}</span>
            </>
          ) : disabledReason}
        </TooltipContent>
      </Tooltip>
    )
  }

  // icon-only 自動包 Tooltip（與 Button icon-only 一致）
  if (effectiveIconOnly && typeof ariaLabel === 'string') {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{itemEl}</TooltipTrigger>
        <TooltipContent>{ariaLabel}</TooltipContent>
      </Tooltip>
    )
  }

  return itemEl
})
SegmentedControlButton.displayName = 'SegmentedControlButton'

/** 一項的字:有文字用文字,只有圖示用它的 aria-label */
const segmentText = (props: SegmentedControlItemProps) => (hasSlotContent(props.children) ? props.children : props['aria-label'] ?? props.value)

const SegmentedControlItem = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Item>,
  SegmentedControlItemProps
>((props, ref) => {
  // 純顯示 / 唯讀:不畫按鈕,選中的把字交給外層
  if (useShowsSelectedText()) return <ReportSelectedItemText value={props.value} text={segmentText(props)} />
  return <SegmentedControlButton {...props} ref={ref} />
})
SegmentedControlItem.displayName = 'SegmentedControlItem'

// Story auto-compile metadata — Phase 2 fill(2026-05-15)
// Sizes 真實 cva keys = xs/sm/md/lg(itemVariants.size),映射 field-height-* token tier
// SegmentedControl 無語意 variant(選中 vs 未選 是 state 不是 variant)— 與 Button.variant 刻意不同(spec「與 Button 的血緣」段)
export const segmentedControlMeta = {
  component: 'SegmentedControl',
  family: 3, // Family 3(Pill Layout)— 對齊 spec frontmatter family:3 + body L42
  variants: {},
  sizes: {
    xs: { fieldHeight: 24, typography: 'caption', iconSize: 16, purpose: 'row-embedded inline action / DataTable inline filter' },
    sm: { fieldHeight: 28, typography: 'body', iconSize: 16, purpose: 'compact chrome bar / dense toolbar' },
    md: { fieldHeight: 32, typography: 'body', iconSize: 16, purpose: '預設 — form field 對齊' },
    lg: { fieldHeight: 36, typography: 'body-lg', iconSize: 20, purpose: 'prominent 切換(landing 主視覺 / marketing form);不以觸控當理由' },
  },
  // 2026-07-04 audit 對齊:cva 無 active(按下)專屬樣式,移除 'active'
  // 'selected' = data-[state=on](2026-07-07 meta 詞彙統一補列:持續選中一律 'selected';cva 無按壓 active 樣式)
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-surface'],
    fg: ['text-fg-disabled', 'text-fg-secondary', 'text-foreground', 'text-primary'], // selected 態 cva data-[state=on]:text-primary 實際消費(2026-07-06 選中改 base)
    ring: ['--ring'],
  },
  defaultSize: 'md',
} as const

export { SegmentedControl, SegmentedControlItem, segmentedControlVariants, itemVariants as segmentedControlItemVariants }
export type { SegmentedControlSize }
