/**
 * @internal — 文字輸入控件(Input / Textarea)共用的那一段:目前的值、錯誤、字數計數與超過上限、輸入元素要掛的屬性。
 * 兩顆只差在畫出來的元素與框;行為的規則在 field-controls.spec.md 與 form-validation.spec.md,這裡只放實作。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { cn } from '@/lib/utils'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { useFormReset } from '@/design-system/hooks/use-form-reset'
import { disabledPlaceholder, useHeldStop, useFieldContext, useFieldControlIdentity, useFieldEmptyDisplay, useResolvedFieldInvalid } from './field-context'
import { FieldDescriptionRow, useControlCharCount, useControlOverLimit } from './field-count'
import { FieldError } from './field'
import type { FieldMode, FieldVariantInternal } from './field-types'

// ── 消費的 SSOT ──
// - components/Field(FieldDescriptionRow / FieldError / field-context / field-count):說明列、錯誤字、字數計數照它們
// - hooks/use-controllable、use-form-reset:受控值與表單重設
// - spec: components/Field/field-controls.spec.md、form-validation.spec.md

type TextValue = string | number | readonly string[]
type TextElement = HTMLInputElement | HTMLTextAreaElement

interface TextControlOptions<E extends TextElement> {
  ref: React.ForwardedRef<E>
  mode: FieldMode
  variant: FieldVariantInternal
  error: boolean
  id: string | undefined
  value: TextValue | undefined
  /** 使用端給 `defaultValue ?? ''`(預設值留在公開元件上,公開介面的檢查讀得到) */
  defaultValue: TextValue
  maxLength: number | undefined
  showCount: boolean
  allowOverLimit: boolean
  showPlaceholderWhenDisabled: boolean
  describedBy: string | undefined
  errorMessageId: string | undefined
  onBlur: React.FocusEventHandler<E> | undefined
  /** 使用端其餘的 props(`aria-label` / `aria-labelledby` / `placeholder` / `onChange` 從這裡讀) */
  props: Pick<React.InputHTMLAttributes<E>, 'aria-label' | 'aria-labelledby' | 'placeholder' | 'onChange'>
}

export function useTextControl<E extends TextElement>({
  ref, mode, variant, error: ownError, id, value, defaultValue, maxLength, showCount, allowOverLimit, showPlaceholderWhenDisabled, describedBy, errorMessageId, onBlur, props,
}: TextControlOptions<E>) {
  const fieldCtx = useFieldContext()
  const hint = disabledPlaceholder(mode, showPlaceholderWhenDisabled, props.placeholder), emptyDisplay = useFieldEmptyDisplay(hint)
  // error 合併:自身 error prop OR Field context invalid OR 超過字數上限
  const fieldInvalid = useResolvedFieldInvalid(ownError)
  const disabled = mode === 'disabled'
  // 同一個 Field 裡第幾個控件決定用誰的 id;名字:使用端的 > Field 標籤(field-context.ts;field.spec.md「一個 Field 放一組控件」)
  const { id: inputId, labelledBy, inputLabelledBy } = useFieldControlIdentity({ id, ariaLabel: props['aria-label'], ariaLabelledBy: props['aria-labelledby'] })

  // ── view mode(+ readonly 空值)純展示,不渲染原生輸入元素 ──
  // 2026-07-08 user 拍板:readonly 空值也走純展示顯 '-'(readonly **有值** 仍走原生輸入元素 readOnly,
  // 保留選取/複製語意 — field-controls.spec.md「null / undefined 值」)。uncontrolled `defaultValue` 也算有值。
  // 2026-07-14 R2:resolved value 走 useControllable 內部 SSOT(Radix idiom,同 Select / Pagination)。uncontrolled 時
  // 原生輸入元素由 value={resolved} 驅動(defaultValue 只作初始值,不落 DOM attribute),避免兩個缺陷:
  // (1) remount-stale — 切 view / readonly(輸入元素 unmount)再回 edit,從 defaultValue attribute 重掛 → 顯示 stale 初始值;
  // (2) form.reset() stale — HTML 標準 reset 不發 input event(useFormReset 修)。
  // controlled(傳 value)時 useControllable 純 passthrough。consumer onChange 不接進 hook(保留 native event signature),在下方另行轉發。
  const [resolved, setResolved, putBack] = useControllable<TextValue>({ value, defaultValue })
  const displayValue = resolved != null && resolved !== '' ? String(resolved) : null
  // innerRef 供 useFormReset 問它在哪張表單,同時轉發 forwardRef ref
  const innerRef = React.useRef<E>(null)
  const emptyReadonly = mode === 'readonly' && displayValue == null, held = useHeldStop(innerRef, mode === 'readonly' || mode === 'edit', emptyReadonly, props['aria-label'], labelledBy)
  const displayOnly = mode === 'view' || emptyReadonly

  useFormReset(innerRef, value !== undefined ? null : () => { putBack(defaultValue) }, displayOnly)
  const setRef: (node: E | null) => void = useComposedRefs<E>(innerRef, ref)

  // 超過字數上限(field-controls.spec.md「字數計數」超過上限;Field/field-count.tsx useControlOverLimit):計數當下變色,紅框 + 說明離開欄位才出現。
  // 可以超打(allowOverLimit)與外部給的值本來就超過,是同一個狀態、同一種樣子。
  const overLimit = useControlOverLimit({
    count: String(resolved ?? '').length,
    maxLength,
    editable: mode === 'edit' && variant !== 'naked',
    controlRef: innerRef,
  })
  const error = fieldInvalid || overLimit.errorText != null
  // 字數計數(Field/field-count.tsx;規則 field-controls.spec.md「字數計數」):只在有輸入元素的框顯示(純顯示 / 表格格不顯示)。
  // 在 Field 裡交給 Field 畫在說明那一行右端;單獨用時由下方 `withStandaloneLines` 畫一行。Hook 一律呼叫(Rules of Hooks),不顯示時 enabled=false。
  const charCount = useControlCharCount({
    enabled: showCount && !displayOnly && variant !== 'naked',
    value: resolved,
    maxLength,
    controlId: inputId,
    disabled,
    over: overLimit.over > 0,
  })
  // 單獨用時「超過上限」那一行一出現過,框外那一層就一直留著:之後開始編輯、那一行收掉時框不重掛(焦點留在輸入元素;同 LinkInput「這一層一律存在」)
  const { standaloneError } = overLimit
  const [keepColumn, setKeepColumn] = React.useState(false)
  useLayoutEffect(() => {
    if (standaloneError) setKeepColumn(true)
  }, [standaloneError])
  const ariaDescribedBy = [describedBy ?? fieldCtx?.descriptionId, charCount.countId, overLimit.errorLineId].filter(Boolean).join(' ') || undefined

  // 錯誤、必填、說明:輸入元素與唯讀清空後接著焦點的外框接同一組
  const aria = {
    'aria-invalid': error || undefined,
    'aria-required': fieldCtx?.required || undefined,
    'aria-describedby': ariaDescribedBy,
    'aria-errormessage': errorMessageId ?? (error ? (fieldCtx?.errorId ?? overLimit.errorLineId) : undefined),
  }

  return {
    inputId, displayValue, displayOnly, emptyDisplay, innerRef,
    /** 純顯示的那個外框掛這個:唯讀停著焦點時值被清空,由它接著 */
    shell: { ref: innerRef as React.RefObject<never>, id: inputId, 'data-field-mode': mode, ...(held && { ...held, ...aria }) },
    /** 停用又沒有值時改畫的提示字;不改畫、或有值 = undefined */
    hint: displayValue == null ? hint : undefined, error, ariaDescribedBy,
    text: String(resolved ?? ''),
    /** 放在使用端 `{...props}` 前面 */
    before: {
      ref: setRef,
      // 開了計數又沒有 id(單獨用、使用端沒給)時,計數 hook 自動給一個(播報以 id 找輸入元素);其餘 = inputId
      id: charCount.controlId,
      'aria-labelledby': inputLabelledBy,
      value: resolved,
      // 上限:預設交給原生(打到上限擋住);可以超打時不交給原生,超過由 overLimit 報錯
      maxLength: allowOverLimit ? undefined : maxLength,
      // 送出時算錯(useFormValidation 讀它;值 = 「超過上限 N 字」那一句)
      'data-over-limit': overLimit.submitMarker,
      readOnly: mode === 'readonly',
      disabled,
      ...aria,
    },
    /** 放在使用端 `{...props}` 後面 */
    after: {
      // 停用又沒有值畫「-」,不畫提示字,除非使用端打開 `showPlaceholderWhenDisabled`(field-controls.spec.md「null / undefined 值」);仍是原生輸入元素,框高與計數不變
      placeholder: disabled && displayValue == null ? emptyDisplay : props.placeholder,
      // 寫回 resolved SSOT(controlled 時 useControllable 內部為 no-op)再轉發 consumer onChange。
      // 開始編輯就收掉「超過上限」那一行(form-validation.spec.md 規則 5)
      onChange: (e: React.ChangeEvent<E>) => {
        setResolved(e.target.value)
        overLimit.onChange()
        props.onChange?.(e)
      },
      // 離開欄位才驗「超過上限」(規則 2 / 6);consumer 的 onBlur 先跑
      onBlur: (e: React.FocusEvent<E>) => {
        onBlur?.(e)
        overLimit.onBlur()
      },
    },
    /**
     * 單獨用:框 + 計數那一行(+「超過上限」那一行)包在同一層 `flex-col gap-1`(= Field 欄內的排法,框下 4px)。
     * 沒開計數、也沒有「超過上限」那一行、或在 Field 裡(計數與那一行由 Field 畫):只有框,不多包一層。
     */
    withStandaloneLines: (frame: React.ReactElement, className: string | false, style?: React.CSSProperties) => {
      const count = charCount.countId ? charCount.standalone : null
      if (!count && !standaloneError && !keepColumn) return frame
      return (
        <div className={cn('flex flex-col gap-1 min-w-0', className)} style={style}>
          {frame}
          {count && <FieldDescriptionRow count={count} countId={charCount.countId!} />}
          {standaloneError && <FieldError id={standaloneError.id}>{standaloneError.text}</FieldError>}
        </div>
      )
    },
  }
}
