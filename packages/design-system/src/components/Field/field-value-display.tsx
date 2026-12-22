// ── 消費的 SSOT ──
// - 外框(唯讀 = 灰底框、純顯示 = 沒有框)與尺寸:./field-wrapper.tsx `fieldWrapperStyles`(field-controls.spec.md「Mode」)
// - 空值符號與字色:./field-context.ts `useFieldEmptyDisplay` / `fieldEmptyColorClass`(field-controls.spec.md「null / undefined 值」)
// - 有沒有東西要畫:../../lib/slot-content.ts `hasSlotContent`
/**
 * @internal — Slider、SegmentedControl 共用:欄位切成純顯示 / 唯讀時不畫控件,只顯示同一個值。
 *
 * 兩種模式的值長得一樣,差別只有唯讀那一圈灰底框(field-controls.spec.md「Mode」)——跟 RadioGroup / Switch / Checkbox 同一條:
 * 唯讀 = 灰框 + 值、按 Tab 停得到;純顯示 = 只有值、不是停點。user 2026-12-22:
 * 「02-003研究一下純顯示是否直接跟唯讀一樣的顯示值的方式即可…然後滑桿按照類似邏輯應該也是顯示值即可？」。
 */
import * as React from 'react'
import { cn } from '@/lib/utils'
import { hasSlotContent } from '@/design-system/lib/slot-content'
import { useFieldContext, fieldEmptyColorClass, useFieldEmptyDisplay } from './field-context'
import { fieldWrapperStyles } from './field-wrapper'

export interface FieldValueDisplayProps extends React.HTMLAttributes<HTMLDivElement> {
  mode: 'view' | 'readonly'
  size: 'sm' | 'md' | 'lg'
  /** 要顯示的值;`null` / 空字串 = 照 Field 的空值符號 */
  text: React.ReactNode
}

export const FieldValueDisplay = React.forwardRef<HTMLDivElement, FieldValueDisplayProps>(
  ({ mode, size, text, className, ...props }, ref) => {
    const fieldCtx = useFieldContext()
    const emptyDisplay = useFieldEmptyDisplay()
    const isEmpty = !hasSlotContent(text) || text === ''
    const readonlyProps = mode === 'readonly' ? { 'data-readonly': 'true', tabIndex: 0 } : {}
    return (
      <div
        role="group"
        aria-labelledby={props['aria-label'] ? undefined : fieldCtx?.labelId}
        aria-invalid={(mode === 'readonly' && fieldCtx?.invalid) || undefined}
        data-field-mode={mode}
        {...readonlyProps}
        {...props}
        ref={ref}
        className={cn(fieldWrapperStyles({ size, mode, variant: 'default' }), className)}
      >
        <span className={isEmpty ? fieldEmptyColorClass(mode) : 'text-foreground tabular-nums'}>{isEmpty ? emptyDisplay : text}</span>
      </div>
    )
  },
)
FieldValueDisplay.displayName = 'FieldValueDisplay'
