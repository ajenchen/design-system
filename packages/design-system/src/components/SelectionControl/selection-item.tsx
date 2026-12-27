/**
 * @internal — DS-internal 單元(per `packages/design-system/ds-canonical/rules/ui-development.md` Public vs Internal canonical;spec frontmatter `isInternal`)。
 * 不進 root barrel front-door;由 Checkbox / RadioGroup wrap 消費,end-user app 請用 wrapper 元件。
 */
import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { maxLinesClass } from '@/lib/max-lines-class'
import { cn } from '@/lib/utils'
import { DataAvatar, type AvatarData } from '@/design-system/components/Avatar/avatar'
import { ICON_SIZE, AVATAR_SIZE, blockAvatarSize, itemPrefixAlignVariants, prefixBlockAlign, ROW_TEXT_PADDING, type RowTextKind, useRowAvatarScope } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import { ReportSelectedItemText, useShowsSelectedText } from './selected-item-text'

// ── Selection Item Styles ───────────────────────────────────────────────────
// Checkbox 和 RadioGroup 共用的 item 佈局。
//
// 結構(item-anatomy.spec.md 4-slot 模型):
//   [control] [optional prefix(icon|avatar)] [content(label/desc)](3-slot,見 spec「定位」)
//
// padding 公式：py = (field-height - 1lh) / 2
//   - 單行時 item 高度 = field-height（對齊同 size 的 Input）
//   - 多行時 padding 不變（文字間距一致）
//   - density 切換時 field-height 自動調整，padding 跟著算
//
// 容器設 text-body / text-body-lg 建立 1lh context（div 上正常繼承）。
//
// ── 字級 + 上下留白 = item-anatomy.tsx `ROW_TEXT_PADDING[字的種類][列尺寸]` ──
// 字的種類照 `readingMode`(item-anatomy.spec.md「兩種閱讀模式」):預設閱讀(選項的說明多半是要讀完的句子,行高 1.5);
// 說明是辨認用的短資料(挑人時的信箱、職稱)傳 `readingMode="scanning"` 快速找(多 leading-compact,說明降一級)。
// 上下留白的式子兩排都由 field-wrapper.tsx `fieldRowPaddingY` 組成,這裡不另寫。

// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export const selectionItemStyles = cva(
  'group/selection-item flex items-start gap-2',
  {
    variants: {
      // py 公式的唯一住所 = field-wrapper.tsx `fieldRowPaddingY`(Switch 自帶標題的設定列同一份)
      readingMode: { scanning: '', reading: '' },
      size: { sm: '', md: '', lg: '' },
    },
    compoundVariants: (['scanning', 'reading'] as const).flatMap((readingMode) =>
      (['sm', 'md', 'lg'] as const).map((size) => ({ readingMode, size, class: ROW_TEXT_PADDING[readingMode][size] })),
    ),
    defaultVariants: {
      readingMode: 'reading',
      size: 'md',
    },
  }
)

// ── Selection Group 版面(CheckboxGroup / RadioGroup 共用)──
// 規格唯一住所 = checkbox.spec.md「Orientation」(該檔「Radio 共用本規格」):
//   vertical(預設)= `grid`,零外部間距 —— 列距由每列 SelectionItem 的 py 獨家擁有(「Canonical 鐵律:零外部 gap」)
//   horizontal      = `flex flex-wrap gap-4` —— 列的 py 不往左右擴散,並排才需要顯式間距
// 兩個群組元件都呼叫這一支,不各自寫字串:2026-11-26 前 RadioGroup 根節點寫死 `grid`,
// orientation="horizontal" 只交給 Radix 改方向鍵與 aria-orientation、版面照樣直排(DS 自家範例因此手寫 gap-4 加豁免)。
// 機械閘 scripts/gates/browser/radio-group-tab-stop-invariant.mjs 量 Radio 橫排同一列、間距 = Checkbox 橫排實量值,直排列距 = 0。
export type SelectionGroupOrientation = 'vertical' | 'horizontal'
export function selectionGroupLayoutClass(orientation: SelectionGroupOrientation | undefined = 'vertical'): string {
  return orientation === 'horizontal' ? 'flex flex-wrap gap-4' : 'grid'
}

type SizeKey = 'sm' | 'md' | 'lg'

// 控件停用、這一列自己沒寫 `disabled`(整組停用、或只寫在控件上):文字與圖示照控件的停用記號變,跟唯讀同一種做法。
// 只認「自己前面那一格控件」:字與圖示的父層緊跟在 `data-selection-control` 後面。說明裡再放一列時,內外兩列各看各的控件(寫成 group 的話,外層停用會連裡面可用的那一列一起變灰)。
const DISABLED_BY_CONTROL_TEXT = '[[data-selection-control]:has([data-disabled])~*>&]:text-fg-disabled'

// Avatar 尺寸 + Icon 尺寸從 item-layout module 共用,不在此 re-declare(避免漂移)
// AVATAR_SIZE / ICON_SIZE 都是 item-layout 的 canonical 常數。
//
// SelectionItem 跟 MenuItem 的差異:SelectionItem 有 control(checkbox/radio)。
// block 模式時 **control 跟 prefix 一起走 block 高度**——兩者都在 text block center,
// 維持「selection + identity」是一組的視覺語意,不會歪斜。
const AVATAR_PX = AVATAR_SIZE

// ── Block 對齊容器 ──
// 字的種類 × 列尺寸 → item-anatomy.tsx `prefixBlockAlign`(閱讀 = `block-reading[-lg]`,快速找 = `block-sm / md / lg`);
// 公式只住 item-anatomy.tsx(PREFIX_BLOCK_FORMULA);`1lh` 會 resolve 到 label 的 line-height。
// 0.1.0-beta.162 前本檔自己寫一份同值的式子。

// ── Selection Item ──────────────────────────────────────────────────────────
// 通用 item 行：control + 可選 prefix(icon/avatar) + label + description。
// prefix 走 24px 閾值規則;control 跟 prefix 同一條線(小 prefix / 沒有 prefix → 第一行;大頭像 + 說明 → 一起對文字塊中心)。
// 規則:item-anatomy.spec.md「SelectionItem:Control 跟 Prefix 同高度」(2026-12-09 前這兩行寫「control 永遠對第一行、各自獨立」,與下方實作相反)。

export interface SelectionItemProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof selectionItemStyles> {
  /** Checkbox 或 RadioGroupItem 元素(永遠存在;上下跟 prefix 同一條線) */
  control: React.ReactNode
  /** Label 文字 */
  label: React.ReactNode
  /** 描述文字(fg-secondary;閱讀永遠 14px,快速找比名字小一級) */
  description?: React.ReactNode
  /**
   * 說明那一行的字(item-anatomy.spec.md「兩種閱讀模式」):預設 `"reading"` 閱讀 —— 說明是要讀完的句子(選項的解釋);
   * 說明是辨認用的短資料(挑人時的信箱、職稱)傳 `"scanning"` 快速找(字級、行高、上下留白、大頭像尺寸一起換)。
   */
  readingMode?: RowTextKind
  /**
   * 可選的左側 icon(在 control 之後、label 之前)。LucideIcon 型別,元件內部控制尺寸
   * (16/16/20px @ sm/md/lg)。**永遠 inline 對齊第一行 label**(icon ≤24px)。
   * 與 `avatar` 互斥。
   */
  icon?: LucideIcon
  /**
   * 可選的左側 avatar(在 control 之後、label 之前)。`AvatarData` 資料型別,元件內部渲染 Avatar。
   * 尺寸由 `description` 自動決定(跟 MenuItem 同 convention):
   * - 無 desc → inline(20/24/24px),跟 control 同步在 label 第一行
   * - 有 desc → block(item-anatomy.spec.md「Avatar 尺寸選擇」依 `readingMode` 查表:閱讀 36/40/44px、快速找 32/32/40px),跟 control 同步在 text block center
   * - 同一份名單只用一種頭像:在 CheckboxGroup / RadioGroup 裡,任一列有頭像 + 說明 → 整個群組都用大頭像;
   *   沒有說明的那幾列也是大頭像,列跟著頭像長高、control 與名字對頭像中間(同 MenuItem;item-anatomy.spec.md 同段)
   *
   * Block 模式時 **control(checkbox/radio)也一起走 block 高度**——兩者都在
   * text block center,不會歪斜。與 `icon` 互斥。
   */
  avatar?: AvatarData
  /** htmlFor（label 指向 control 的 id） */
  htmlFor?: string
  /** disabled 狀態影響 label 顏色 */
  disabled?: boolean
  /**
   * Label 最大行數(line-clamp 截斷)。
   *
   * - `undefined`(預設 prop 值未傳)→ 套用元件預設 `'none'`(form 欄位允許任意長度)
   * - 數字 → 截斷到該行數
   * - `'none'` → 明確不截斷(語意等同預設)
   *
   * 為什麼用 `'none'` 而不是 `undefined`?React props 的 destructure default 在
   * `undefined` 時會接管,要明確覆寫必須用非 undefined 的 sentinel。
   */
  labelMaxLines?: number | 'none'
  /**
   * Description 最大行數。預設 `'none'`(不截)。
   */
  descMaxLines?: number | 'none'
  className?: string
}

// ── PrefixSlot — 24px 閾值規則 ──
// icon(永遠 ≤24px)→ inline;avatar + 無 desc → inline;avatar + 有 desc → block(centered on text block)
type PrefixSlotProps = {
  icon: LucideIcon | undefined
  avatar: AvatarData | undefined
  sizeKey: SizeKey
  alignClass: string
  avatarPx: number
  disabled: boolean | undefined
}
function PrefixSlot({ icon: Icon, avatar, sizeKey, alignClass, avatarPx, disabled }: PrefixSlotProps) {
  if (!Icon && !avatar) return null
  return (
    <div className={alignClass}>
      {Icon && (
        <Icon
          size={ICON_SIZE[sizeKey]}
          // 自己帶字色(跟標籤同一個):不寫就繼承外面,放在停用那一列的說明裡會跟著變灰
          className={cn('shrink-0', disabled ? 'text-fg-disabled' : cn('text-foreground', DISABLED_BY_CONTROL_TEXT))}
          aria-hidden
        />
      )}
      {!Icon && avatar && (
        <DataAvatar src={avatar.src} alt={avatar.alt} color={avatar.color} hoverCard={avatar.hoverCard} size={avatarPx} />
      )}
    </div>
  )
}

// ── ContentSlot — label + optional description ──
// inline-style fontSize 繞 tailwind-merge 把 text-body / text-fg-secondary 誤判同組衝突的 bug
type ContentSlotProps = {
  mode: RowTextKind
  htmlFor: string | undefined
  disabled: boolean | undefined
  label: React.ReactNode
  description: React.ReactNode | undefined
  sizeKey: SizeKey
  labelClampClass: string | undefined
  descClampClass: string | undefined
}
// 說明的字級與名字↔說明的間距照 ItemContent 同一張(item-anatomy.tsx ItemContent 的 mode × size):
// 閱讀 = 永遠 body 14;快速找 = sm / md caption 12、lg body 14(行高 leading-compact 由列容器 ROW_TEXT_PADDING.scanning 給)
const DESC_FONT: Record<RowTextKind, Record<SizeKey, string>> = {
  reading: { sm: 'var(--font-body-size)', md: 'var(--font-body-size)', lg: 'var(--font-body-size)' },
  scanning: { sm: 'var(--font-caption-size)', md: 'var(--font-caption-size)', lg: 'var(--font-body-size)' },
}
function ContentSlot({ mode, htmlFor, disabled, label, description, sizeKey, labelClampClass, descClampClass }: ContentSlotProps) {
  // 沒有控件可以點(CheckboxGroup 的檢視模式):名稱是一般文字,不是 <label>,也不是手形
  const Name = (htmlFor ? 'label' : 'span') as 'label'
  return (
    <div className="min-w-0 flex-1">
      <Name
        htmlFor={htmlFor}
        // 2026-06-10 a11y:styled-disabled label 明告 inactive(WCAG 1.4.3 豁免可機判;對齊 FieldLabel 同修;a11y 補強不動 SSOT = AUTO 分權,user 要求所有任務都做到完美完整)
        aria-disabled={disabled || undefined}
        className={cn(
          'block break-words',
          labelClampClass,
          // 唯讀點了不會變,游標是一般箭頭(selection-item.spec.md「唯讀」)。唯讀記號在控件上(整組唯讀由 RadioGroup 往下傳),這裡看它,不用每個使用端再說一次;唯讀的組裡停用的那一項是禁止符號,所以唯讀那條要排除停用
          disabled ? 'text-fg-disabled cursor-not-allowed' : !htmlFor ? 'text-foreground' : 'text-foreground cursor-pointer [[data-selection-control]:has([data-readonly=true]):not(:has([data-disabled]))~*>&]:cursor-default [[data-selection-control]:has([data-disabled])~*>&]:cursor-not-allowed',
          !disabled && DISABLED_BY_CONTROL_TEXT,
        )}
      >
        {label}
      </Name>
      {description && (
        <p
          // 2026-09-29 a11y(待辦總帳 OE21):與上方 label 同一條理由 —— 說明文字跟著降成 fg-disabled 時也要明告 inactive,
          // 否則 axe color-contrast 把它當一般文字誤報(RadioGroup 狀態行為 / SelectionControl 前綴圖示兩則 story)
          aria-disabled={disabled || undefined}
          className={cn(
            mode === 'scanning'
              ? (sizeKey === 'lg' ? 'mt-[var(--item-gap-label-desc-scanning-lg)]' : 'mt-[var(--item-gap-label-desc-scanning)]')
              : (sizeKey === 'lg' ? 'mt-[var(--item-gap-label-desc-reading-lg)]' : 'mt-[var(--item-gap-label-desc-reading)]'),
            'break-words',
            descClampClass,
            disabled ? 'text-fg-disabled' : cn('text-fg-secondary', DISABLED_BY_CONTROL_TEXT),
          )}
          style={{ fontSize: DESC_FONT[mode][sizeKey] }} // @token-registry-ok: 值就是字級 token;寫成 class 會被 tailwind-merge 跟文字色 class 判成同一組而吃掉(見本檔 ContentSlot 註解;2026-12-22)
        >
          {description}
        </p>
      )}
    </div>
  )
}

const SelectionItem = React.forwardRef<HTMLDivElement, SelectionItemProps>(
  (
    {
      control,
      label,
      description,
      icon: Icon,
      avatar,
      htmlFor,
      disabled,
      readingMode = 'reading',
      size,
      labelMaxLines = 'none',
      descMaxLines = 'none',
      className,
      style,
      ...props
    },
    ref
  ) => {
    const sizeKey: SizeKey = size ?? 'md'
    if (process.env.NODE_ENV !== 'production' && Icon && avatar) {
      dsDevWarn('selection-item/icon-and-avatar', '[SelectionItem] `icon` 和 `avatar` 互斥,只會渲染 icon。')
    }
    // 同一份名單只用一種頭像(item-anatomy.spec.md「Avatar 尺寸選擇」):這一列、或同一個群組(CheckboxGroup / RadioGroup 的 RowAvatarScope)
    // 裡任一列「頭像 + 說明」→ 大頭像,依 `readingMode` 查那張表;整個群組都沒有說明 → 小頭像。不在群組裡的列(單獨展示)只看自己。同 MenuItem(menu-item.tsx bigAvatar)。
    const hasAvatar = !!avatar && !Icon
    const bigAvatar = useRowAvatarScope(hasAvatar, !!description)
    const avatarPx = bigAvatar ? blockAvatarSize(readingMode, sizeKey) : AVATAR_PX.inline[sizeKey]
    // Block 對齊:大頭像 + 有說明 → control 跟 prefix(avatar)一起走 block 高度,「selection + identity」視覺單元不歪斜;沒有說明 → 兩者對第一行
    const useBlock = hasAvatar && avatarPx > 24 && !!description
    const alignClass = itemPrefixAlignVariants({ align: useBlock ? prefixBlockAlign(readingMode, sizeKey) : 'inline' })
    // 大頭像卻沒有說明:列至少跟頭像一樣高、control 與名字對頭像中間(fieldRowPaddingY 的 --item-row-min-h;同 menu-item.tsx rowMinH)。
    // 每一列都設(沒有就 0),不從外層繼承。
    const rowMinH = bigAvatar && !description ? avatarPx : 0
    // RadioGroup 純顯示 / 唯讀:只畫選中那一項的名稱(selection-item.spec.md「唯讀」)
    if (useShowsSelectedText()) return <ReportSelectedItemText value={React.isValidElement<{ value?: unknown }>(control) ? control.props.value : undefined} text={label} />

    return (
      <div
        ref={ref}
        className={cn(selectionItemStyles({ readingMode, size }), className)}
        style={{ '--item-row-min-h': `${rowMinH}px`, ...style } as React.CSSProperties}
        {...props}
      >
        <div data-selection-control="" className={alignClass}>{control}</div>
        <PrefixSlot icon={Icon} avatar={avatar} sizeKey={sizeKey} alignClass={alignClass} avatarPx={avatarPx} disabled={disabled} />
        <ContentSlot
          mode={readingMode}
          htmlFor={htmlFor}
          disabled={disabled}
          label={label}
          description={description}
          sizeKey={sizeKey}
          labelClampClass={maxLinesClass(labelMaxLines)}
          descClampClass={maxLinesClass(descMaxLines)}
        />
      </div>
    )
  }
)
SelectionItem.displayName = 'SelectionItem'

// Story auto-compile metadata — Phase 1+2 migration
export const selectionItemMeta = {
  component: 'SelectionItem',
  family: 2,
  variants: {},
  sizes: {
    sm: {},
    md: {},
    lg: {},
  },
  defaultSize: 'md',
  states: ['default', 'disabled'], // disabled 是唯一視覺狀態;selected / hover 屬傳入的 control(spec「為何無 ColorMatrix / StateBehavior」)
  tokens: {
    fg: ['text-foreground', 'text-fg-secondary', 'text-fg-disabled'],
  },
} as const

export { SelectionItem }
