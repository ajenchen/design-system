import * as React from 'react'
import { type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import type { FieldMode, FieldVariant, FieldVariantInternal, FieldWidth, DisabledPlaceholderProps } from '@/design-system/components/Field/field-types'
import type { InlineActionConfig } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { readonlyTabStopProps, readonlyFieldAria, ReadonlyFormValue, fieldWrapperStyles, fieldWidthVariant, fieldWidthStyle, bareInputStyles, focusFieldInputFromChrome, FIELD_TEXT_ENTRY_CURSOR } from '@/design-system/components/Field/field-wrapper'
import { disabledPlaceholder, useFieldEmptyDisplay, fieldEmptyColorClass } from '@/design-system/components/Field/field-context'
import { useFieldContext, useStopFollows, useFieldControlIdentity, useResolvedFieldSize, useResolvedFieldDisabled, useResolvedFieldMode, useResolvedFieldVariant, useResolvedFieldInvalid } from '@/design-system/components/Field/field-context'
import { RowSizeProvider } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { FieldEndActions } from '@/design-system/components/Field/field-end-actions'
import { TruncatedText } from '@/design-system/patterns/element-anatomy/truncated-text'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { toHalfWidth } from '@/design-system/lib/half-width'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'

// ── Format ──────────────────────────────────────────────────────────────────

export interface NumberFormatOptions {
  /** 小數位數 */
  precision?: number
  /** 前綴（如 '$'、'NT$'） */
  prefix?: string
  /** 後綴（如 '%'、'元'） */
  suffix?: string
  /** locale（預設 'en-US'） */
  locale?: string
}

/** 沒有值:空字串也算(後端、表單常拿它當「沒填」;number-input.spec.md「邊界案例」Empty) */
const isBlank = (value: unknown): value is null | undefined | '' => value == null || value === ''

function formatNumber(
  value: number | null | undefined,
  options: NumberFormatOptions = {},
): string {
  if (isBlank(value)) return ''
  const { precision, prefix = '', suffix = '', locale = 'en-US' } = options
  // 2026-07-18 決策4:precision guard —— 負數/小數/超界進 Intl.NumberFormat 會 RangeError(crash)。
  //   clamp 回合法 Intl 範圍 [0,20](spec canonical ≤6);超界 dev-warn。維持 number 型別(對齊世界級 4 家)。
  let safePrecision = precision
  if (precision != null) {
    const whole = Math.round(precision)
    if (whole !== precision || precision < 0 || precision > 6) {
      if (process.env.NODE_ENV !== 'production') {
        dsDevWarn('number-input/precision-out-of-range', `[DS] NumberInput precision ${precision} 超出 canonical 範圍 0-6(或非整數)→ clamp。請傳 0-6 整數。`)
      }
    }
    safePrecision = Math.min(20, Math.max(0, whole))
  }
  const formatted = safePrecision != null
    ? value.toLocaleString(locale, { minimumFractionDigits: safePrecision, maximumFractionDigits: safePrecision })
    : value.toLocaleString(locale)
  return `${prefix}${formatted}${suffix}`
}

/**
 * 去掉這個語系的千分位符號(en-US「,」、fr-FR 窄空白,打一般空白也算):畫面平常就顯示它,照著打、整串貼回來要讀得懂。
 * 只去小數點前面的 —— 千分位不會在小數點後面,「1.234,5」照舊讀不懂。編輯中的小數點一律是「.」,所以千分位是「.」的語系(de-DE)不去。
 */
function withoutGroups(raw: string, locale = 'en-US'): string {
  const group = new Intl.NumberFormat(locale).formatToParts(1234567).find((part) => part.type === 'group')?.value
  if (!group || group === '.') return raw
  const [whole] = raw.split('.', 1)
  return whole.split(group.trim() ? group : /\s/).join('') + raw.slice(whole.length)
}

// Phase B1(2026-05-05):NumberInputDisplay 退場。
// 改用 `<NumberInput mode="view" value={...} prefix={...} ... />`,format 邏輯在 mode='view' 分支重用。

// ── Types ───────────────────────────────────────────────────────────────────

export interface NumberInputProps
  // `defaultValue` 一併 Omit(2026-07-14 dim-26):number-input.spec.md「controlled-only,不支援
  // defaultValue」宣稱的型別面機械封鎖 — 原本仍在型別 surface 且經 {...props} spread 到已
  // controlled 的 input(React value/defaultValue dev warning)。與 LinkInput(link-input.tsx)同款。
  // 原生 `width` / `height` 一併 Omit(2026-11-15「尺寸:甲」):`<input type="text">` 的 HTML width / height 沒有作用,
  // 留著 = 寫了不報錯也不生效(Input 同款,input.tsx InputProps 上方註解)。寬度走下方 `width`,高度由 `size` 決定。
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'value' | 'defaultValue' | 'onChange' | 'type' | 'width' | 'height'>,
    Omit<VariantProps<typeof fieldWrapperStyles>, 'mode' | 'variant' | 'width'>,
    NumberFormatOptions, DisabledPlaceholderProps {
  /** Field mode */
  mode?: FieldMode
  /**
   * 寬度軸(field-controls.spec.md「寬度軸」):`'fill'`(預設)撐滿容器 / 數字 = 固定寬(px;窄容器裡不超出容器)。
   * 不收 `'hug'`:數字欄位依內容寬會隨輸入跳動,目前沒有使用情境(要的話比照 Input 的 field-sizing 做法再開)。
   */
  width?: Exclude<FieldWidth, 'hug'>
  /**
   * Visual chrome(正交於 mode);Phase B1(2026-05-05)新增。
   * - `'default'`(預設)— 完整 Field wrapper chrome。
   * (2026-07-09 `bare` variant 退役;naked = cell-as-input substrate,@internal)
   *
   * 透傳:在 `<Field variant="default">` 內自動繼承 context.variant;per-prop override context。
   */
  variant?: FieldVariant
  /** Error 狀態（正交於 mode）。 */
  error?: boolean
  /** 數值 */
  value?: number | null
  /** 數值變更 */
  onChange?: (value: number | null) => void
  /**
   * 右側框內小鈕(inline action)— 宣告式 API,一顆或多顆(陣列,順序 = 畫面左到右),Field 根據 size 自動渲染;
   * 與 Input.endAction 同一套(尺寸、右緣距離、色、滑過、焦點框、提示、單顆 `disabled`;顆與顆之間 gap-2)。只在編輯狀態渲染。
   * 寫法見 Input.endAction(陣列順序 = 畫面左到右);加減步進不走這裡,照 number-input.spec.md「禁止事項」走 endSlot。
   */
  endAction?: InlineActionConfig | InlineActionConfig[]
  /**
   * 右側 slot(ReactNode)— escape hatch:宣告式 `endAction` 表達不出時用(例:框內小鈕要當選單 / 浮層觸發)。
   * 跟 `endAction` 互斥(同時傳 endSlot 會優先,endAction 被忽略)。規則與 Input.endSlot 相同:
   * 裡面的框內小鈕用公開的 `ItemInlineActionButton` / `ItemInlineAction`,NumberInput 把 slot 包在 `RowSizeProvider value={size}` 裡,尺寸自動跟欄位。
   */
  endSlot?: React.ReactNode
}

// ── Component ───────────────────────────────────────────────────────────────

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  (
    {
      mode: modeProp,
      variant: variantProp,
      error: errorProp = false,
      size: sizeProp,
      value,
      onChange,
      precision,
      prefix,
      suffix,
      locale,
      endAction,
      endSlot,
      width,
      className,
      disabled: disabledProp,
      showPlaceholderWhenDisabled,
      readOnly,
      id: idProp,
      onBlur: onBlurProp,
      onKeyDown: onKeyDownProp,
      'aria-describedby': ariaDescribedByProp,
      'aria-errormessage': ariaErrorMessageProp,
      ...props
    },
    ref
  ) => {
    const fieldCtx = useFieldContext()
    // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
    const { id: controlId, labelledBy, inputLabelledBy } = useFieldControlIdentity({ id: idProp, ariaLabel: props['aria-label'], ariaLabelledBy: props['aria-labelledby'] })
    const error = useResolvedFieldInvalid(errorProp)
    const size = useResolvedFieldSize(sizeProp)
    const disabled = useResolvedFieldDisabled(disabledProp)
    // chrome 透傳:per-prop override context;context 沒值則 'default'
    const variant: FieldVariantInternal = useResolvedFieldVariant(variantProp)
    // 2026-06-08 SSOT:mode 經 useResolvedFieldMode 統一解析(prop > 有效 disabled > Field 的 view / readonly / disabled > readOnly > 'edit';Field 的 edit 不蓋 readOnly,BL-364)
    const resolvedMode: FieldMode = useResolvedFieldMode({ mode: modeProp, disabled, readOnly })
    const frameRef = React.useRef<HTMLDivElement>(null)
    useStopFollows(resolvedMode, frameRef)
    const emptyDisplay = useFieldEmptyDisplay(disabledPlaceholder(resolvedMode, showPlaceholderWhenDisabled, props.placeholder))

    // 2026-07-05 D4 draft state:controlled value 回寫會吃掉輸入中間態('-'、'1.'、'0.0' 等
    // parse 後 lossy 的 raw 字串)— 例:已有值 5 全選打「-」→ onChange(null) 回寫把 DOM 重設
    // 為空,負號被吃、無法打出 -5。修法對齊 Ant InputNumber(底層 @rc-component/input-number InputNumber.tsx#L322-L332:
    // https://github.com/react-component/input-number/blob/868bd31d72de99a2ef0ec5a30f36324b044f6084/src/InputNumber.tsx#L322-L332 )
    // / Adobe Spectrum NumberField(useNumberFieldState.ts#L58-L66 inputValue vs numberValue:
    // https://github.com/adobe/react-spectrum/blob/36f3adde26ccd12f3cc18c9d0293ece0f10e94c7/packages/react-stately/src/numberfield/useNumberFieldState.ts#L58-L66 )的
    // internal draft string canonical:輸入期間 DOM 顯示以 local draft 優先,parse 成功即時同步
    // onChange(parsed);blur / Enter commit 清 draft、顯示回 committed value;Escape 棄未提交
    // raw draft 字串、顯示回 committed value(NumberInput 為 live-commit:每次合法 parse 即
    // onChange,故非回復 pre-edit 原值 — 真 revert 需另存 pre-edit snapshot,屬 API 擴充)。
    // 宣告於 non-edit early return 之前(Rules-of-Hooks,
    // 同 LinkInput 2026-07-04 修法)。
    const [draft, setDraft] = React.useState<string | null>(null)
    // 變成不能編輯就放棄打到一半的字:輸入框換掉時瀏覽器不送失焦(Field/field-controls.spec.md「Mode — 表單三態」)
    if (draft !== null && resolvedMode !== 'edit') setDraft(null)
    const inputRef = React.useRef<HTMLInputElement | null>(null)
    const setRef = useComposedRefs<HTMLInputElement>(inputRef, ref)

    // view / readonly / disabled 都顯示格式化值(span 取代 input)
    if (resolvedMode !== 'edit') {
      return (
        // `host`:唯讀時焦點停在外框,外框自己當提示的觸發點
        <TruncatedText
          className={cn(
            'flex-1',
            resolvedMode === 'disabled' && 'text-fg-disabled cursor-not-allowed',
            // 2026-07-09 空值符號前景 + M24:fieldEmptyColorClass = disabled→fg-disabled / else→foreground(同 readonly value 色)
            isBlank(value) && fieldEmptyColorClass(resolvedMode),
          )}
          host={(text) => (
        <div
          ref={frameRef}
          className={cn(fieldWrapperStyles({ mode: resolvedMode, variant: variant, size, width: fieldWidthVariant(width) }), className)}
          style={fieldWidthStyle(width)}
          data-field-mode={resolvedMode}
          // 2026-09-29 a11y(待辦總帳 OE21):disabled 的純展示殼明告 inactive(對齊 FieldLabel 2026-06-10 同修),
          // 否則 axe 把 fg-disabled 的格式化數字當一般文字誤報 color-contrast(4 則 story)。不是轉發 consumer 的 aria-*,是元件自己的狀態
          aria-disabled={resolvedMode === 'disabled' || undefined}
          // 唯讀 = 可 Tab、不可編輯(field-controls.spec.md「Focus 行為」readonly 那段;角色同編輯態的原生 input = textbox)
          {...readonlyTabStopProps(resolvedMode, 'textbox', { ariaLabel: props['aria-label'], labelledBy, id: controlId, aria: readonlyFieldAria(fieldCtx, { describedBy: ariaDescribedByProp, errorMessage: ariaErrorMessageProp, error }) })}
        >
          {/* 放不下就截斷、滑過看全文(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容。」;data-table.spec.md 十一「截斷必顯 `...`」)。
              2026-12-22 前是沒有裁切的 span:窄欄的金額被外層直接切掉,沒有省略號也沒有提示,切過的數字會被當成完整的數字讀 */}
          {text}
          <ReadonlyFormValue mode={resolvedMode} disabled={disabled} name={props.name} form={props.form} value={value == null ? '' : String(value)} />
        </div>
        )}>
          {isBlank(value) ? emptyDisplay : formatNumber(value, { precision, prefix, suffix, locale })}
        </TruncatedText>
      )
    }

    // edit 模式:raw 數值輸入(draft 承載中間態;value 面語意不變 — 空白 / '-' 視為空、不是有限的數忽略)
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setDraft(e.target.value)
      if (!onChange) return
      // 先去掉前後空白:Number(' ') 是 0,全選按空白會把值改成 0
      const raw = toHalfWidth(e.target.value).trim()
      if (raw === '' || raw === '-') {
        onChange(null)
        return
      }
      let parsed = Number(raw)
      // 讀不懂才去千分位(只剩千分位的「,」照舊是讀不懂:Number('') 是 0)
      if (Number.isNaN(parsed)) parsed = Number(withoutGroups(raw, locale) || NaN)
      // 只收有限的數:Infinity、1e999 不是 NaN,但不是使用者能存的數值
      if (Number.isFinite(parsed)) {
        onChange(parsed)
      }
    }

    return (
      <div
        ref={frameRef}
        className={cn(
          fieldWrapperStyles({ mode: 'edit', variant: variant, size, error, width: fieldWidthVariant(width) }),
          // 整個外框都是輸入處:文字游標 + 點內距 / 邊框就聚焦 input(同 Input;待辦總帳 N53③,
          // 規則 owner field-controls.spec.md「點擊與游標原則」,共用實作 field-wrapper.tsx focusFieldInputFromChrome)
          FIELD_TEXT_ENTRY_CURSOR,
          className,
        )}
        style={fieldWidthStyle(width)}
        onMouseDown={focusFieldInputFromChrome}
        data-field-mode="edit"
        data-error={error ? '' : undefined}
      >
        <input
          ref={setRef}
          type="text"
          inputMode="decimal"
          id={controlId}
          aria-labelledby={inputLabelledBy}
          // 輸入期間 draft(raw 字串)優先;非輸入期間才從 value prop 同步顯示(2026-07-05 D4)
          value={draft ?? (value != null ? String(value) : '')}
          onChange={handleChange}
          // blur / Enter = commit(清 draft,顯示回 committed value);Escape 棄 draft
          onBlur={(e) => { setDraft(null); onBlurProp?.(e) }}
          onKeyDown={(e) => {
            // 輸入法選字的 Enter / Esc 不結算草稿(判準 lib/ime-composition.ts,全 DS 一支;2026-09-30 補)
            if ((e.key === 'Enter' || e.key === 'Escape') && !isImeComposing(e)) setDraft(null)
            onKeyDownProp?.(e)
          }}
          aria-invalid={error || undefined}
          aria-required={fieldCtx?.required || undefined}
          aria-describedby={ariaDescribedByProp ?? fieldCtx?.descriptionId}
          aria-errormessage={ariaErrorMessageProp ?? (error ? fieldCtx?.errorId : undefined)}
          className={bareInputStyles}
          {...props}
        />
        {endSlot ? (
          // endSlot escape hatch:consumer 自控右側 slot(對齊 Input.endSlot canonical;RowSizeProvider 讓 slot 裡的框內小鈕跟欄位尺寸)
          <RowSizeProvider value={size ?? 'md'}>{endSlot}</RowSizeProvider>
        ) : null}
        {/* 一顆或多顆;一律掛著(不畫時傳 undefined),按鈕隨動作消失時才交得了焦點 */}
        <FieldEndActions action={endSlot ? undefined : endAction} size={size ?? 'md'} inputRef={inputRef} />
      </div>
    )
  }
)
NumberInput.displayName = 'NumberInput'

// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const numberInputMeta = {
  component: 'NumberInput',
  family: 4,
  variants: {

  },
  sizes: {

  },
  // 'active' 移除 — Field chrome 無按壓態;stepper 按壓屬內嵌 ItemInlineActionButton(2026-07-07 詞彙統一 DS-wide 按壓訊號盤點:檔內 0 active: utility / 0 *-active token)。
  states: ['default', 'hover', 'focus-visible', 'disabled'],
  tokens: {
    bg: [],
    fg: ['text-fg-disabled', 'text-fg-muted'],
    ring: [],
  },
} as const

// code-quality-allow: dead-export — public API surface — consumer-exposed for future use
export { NumberInput, formatNumber }
