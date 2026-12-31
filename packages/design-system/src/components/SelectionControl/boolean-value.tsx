// @internal — boolean 值展示符號 SSOT(view / readonly 態);consumer 用 Checkbox / Switch 不直用。
// ── 消費的 SSOT ──
// - lucide-react Check / X / Minus(部分勾選,同 checkbox-box.tsx 可改時的橫槓;DS icon canonical:成功/勾 = Check、關閉/否 = X,見 ui-development.md「Icon canonical」)
// - components/Field/field-context.ts(FieldSize 型別 → icon 尺寸對齊 value 文字)
// - tokens/color:text-foreground(展示值中性色,同 readonly value / 空值 canonical)
//
// 世界級對照(M22,2026-07-09 本 session 查證):read-only boolean 顯示 = 勾/叉 icon,中性色(非紅綠):
//   MUI X DataGrid boolean cell = Check / Close(X)icon,中性色(非 red/green;true = foreground.muted、false = foreground.disabled)(來源:https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/material/index.tsx#L799-L800 https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L702-L707)
//   Refine(Ant)BooleanField https://refine.dev/docs/ui-integrations/ant-design/components/fields/boolean-field/ = 勾 / 叉
//   React-admin BooleanField https://marmelab.com/react-admin/BooleanField.html = TrueIcon / FalseIcon(預設 勾 / 叉)
// 為何中性色不用紅叉綠勾:false = 「否」值本身,非「錯誤 / 被拒」;error / warning 是另一條 error token 通道,
// 不靠此 glyph 表達。true/false 同色是本 DS 的選擇(React-admin 預設兩者同色;MUI X 是兩階中性灰)。(來源:https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/material/index.tsx#L799-L800 https://github.com/mui/mui-x/blob/7d387072c89002693bd423eef0b3ab6db87837f9/packages/x-data-grid/src/components/containers/GridRootStyles.ts#L702-L707)
import * as React from 'react'
import { Check, Minus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fieldFramelessValueProps, type FieldSize } from '@/design-system/components/Field/field-context'
import type { FieldMode } from '@/design-system/components/Field/field-types'
import { readonlyFieldFrame, ReadonlyFormValue } from '@/design-system/components/Field/field-wrapper'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { isFormResetting, useFormReset } from '@/design-system/hooks/use-form-reset'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

/**
 * @internal 布林值(勾 / 叉)的讀屏字 —— Checkbox / Switch 的 view 態(含 DataTable 唯讀布林格)共用這一份(2026-11-29,工作區 H9:
 * 修前兩個元件各寫死中文「是 / 否」,英文產品的讀屏也念「否」)。換字經 I18nProvider `boolean-value.true` / `boolean-value.false` / `boolean-value.mixed`(部分勾選,只有 Checkbox 有);
 * 使用端給的 `aria-label` 仍最優先(lib/i18n/README.md「Fallback chain」)。
 */
export type BooleanValue = boolean | 'indeterminate'

export function useBooleanValueLabel(): (checked: BooleanValue) => string {
  const { t } = useI18n()
  return (checked) => (checked === 'indeterminate'
    ? t('boolean-value', 'mixed', '部分勾選') // i18n-allow: DS 預設讀屏字
    : checked
    ? t('boolean-value', 'true', '是') // i18n-allow: DS 預設讀屏字
    : t('boolean-value', 'false', '否')) // i18n-allow: DS 預設讀屏字
}

/**
 * @internal 勾選框與開關的值:目前的值、改值、放回預設(表單重設)。值收在元件自己這一層,不交給 Radix ——
 * 檢視與唯讀不畫 Radix 的 Root,讀不到它裡面的值,切過去就看不到目前勾了什麼。傳了 `checked` 時只轉手,不自己記。
 */
export function useBooleanControl<T extends BooleanValue>({ checked, defaultChecked, onCheckedChange, mode, form, ref }: {
  checked: T | undefined
  defaultChecked: T
  onCheckedChange: ((next: T) => void) | undefined
  mode: FieldMode
  form: string | undefined
  ref: React.ForwardedRef<HTMLButtonElement>
}) {
  const isControlled = checked !== undefined
  const [value, setValue, putBack] = useControllable<T>({ value: checked, defaultValue: defaultChecked })
  const innerRef = React.useRef<HTMLButtonElement | null>(null)
  useFormReset(innerRef, isControlled ? null : () => { if (putBack(defaultChecked)) onCheckedChange?.(defaultChecked) }, mode, form)
  return {
    value,
    change: (next: T) => {
      if (!isControlled && isFormResetting()) return // Radix 放回的是掛上當時的值,不算
      setValue(next)
      onCheckedChange?.(next)
    },
    // innerRef 供 useFormReset 問它在哪張表單,同時轉發 forwardRef ref
    ref: useComposedRefs<HTMLButtonElement>(innerRef, ref) as (instance: HTMLButtonElement | null) => void,
  }
}

// icon 尺寸對齊 value 文字(fieldDisplayTextClass:sm/md → text-body 14px、lg → text-body-lg 16px)。
const booleanIconSize: Record<FieldSize, string> = {
  sm: 'size-3.5', // 14px
  md: 'size-3.5', // 14px
  lg: 'size-4', //   16px
}

/**
 * BooleanValueIcon — boolean 值的展示符號(true = Check 勾 / false = X 叉 / 'indeterminate' = Minus 橫槓),中性 `text-foreground` 色。
 * Checkbox / Switch 的 view + readonly 態、DataTable boolean cell(經 Checkbox)全消費此 SSOT。
 */
export function BooleanValueIcon({
  checked,
  size = 'md',
  className,
}: {
  checked: BooleanValue
  size?: FieldSize
  className?: string
}) {
  const Icon = checked === 'indeterminate' ? Minus : checked ? Check : X
  return <Icon aria-hidden className={cn(booleanIconSize[size], 'text-foreground', className)} />
}

type SharedProps = { checked: BooleanValue; size: FieldSize; rest: object; className?: string }

/**
 * @internal 勾選框與開關的檢視態:一個圖示,`role="img"` + 讀屏字(2026-07-17 d10i2:圖示是 aria-hidden,裸 span 在讀屏上沒有名字)。
 * 使用端給的 aria-label 優先。`fieldLabelId` = 單獨放在 Field 裡時的欄位標籤:名字接成「已同意條款 是」(aria-labelledby 指回自己 = 接上自己的 aria-label)。
 * `frameless`:沒有框的值在 Field 裡掛記號,水平排閱讀情境由 Field 內縮到框內字線(field.spec.md「閱讀情境」)。
 * `valueInName`:值已經寫在旁邊的名稱裡,圖示自己不念。
 */
export function booleanViewValue({ checked, size, rest, className, label, id, ownId, fieldLabelId, frameless, valueInName, ref }: SharedProps & {
  label: string
  id: string | undefined
  ownId: string
  fieldLabelId: string | null | undefined
  frameless: boolean
  valueInName?: boolean
  ref: React.Ref<HTMLSpanElement>
}) {
  const consumerLabel = (rest as { 'aria-label'?: string })['aria-label']
  const namedByField = consumerLabel == null && fieldLabelId != null
  const viewId = id ?? (namedByField ? ownId : undefined)
  return (
    <span
      {...(namedByField ? { 'aria-labelledby': `${fieldLabelId} ${viewId}` } : {})}
      {...rest}
      id={viewId}
      {...fieldFramelessValueProps(frameless)}
      ref={ref}
      {...(valueInName ? {} : { role: 'img', 'aria-label': consumerLabel ?? label })}
      className={cn('inline-flex', className)}
    >
      <BooleanValueIcon checked={checked} size={size} />
    </span>
  )
}

/**
 * @internal 勾選框與開關在 Field 裡的唯讀態(2026-06-12 起「灰框 + 勾/叉」,AI 推導;2026-07-09 ✓/— glyph → Check/X icon):灰框 + 檢視態同款值語言。
 * 理由:同一張唯讀表單裡文字控件有 bg-readonly 灰框鎖定訊號,布林值保留全彩控件會誤導「仍可操作」。
 */
export function readonlyBooleanField({ checked, disabled, name, form, value, ...frame }: Omit<Parameters<typeof readonlyFieldFrame>[0], 'children'> & SharedProps & {
  disabled: boolean
  name: string | undefined
  form: string | undefined
  value: unknown
}) {
  return readonlyFieldFrame({
    ...frame,
    'aria-checked': checked === 'indeterminate' ? 'mixed' : checked,
    'aria-readonly': 'true',
    children: <>
      <BooleanValueIcon checked={checked} size={frame.size} />
      {checked === true && <ReadonlyFormValue mode="readonly" disabled={disabled} name={name} form={form} value={String(value ?? 'on')} />}
    </>,
  })
}
