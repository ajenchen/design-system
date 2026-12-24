import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import type { useFormValidation } from '@/design-system/components/Field/use-form-validation'

/**
 * 存完留在原地的那一對按鈕(規則:components/Dialog/dialog.spec.md「Footer 按鈕」第二列)。放在 `<form>` 裡、緊接在欄位下方、靠左;
 * 還原 = 回到上次儲存的值。欄位 → 按鈕 = loose × 2(tokens/layoutSpace/layoutSpace.spec.md 規則 3「組 ↔ 組」)。
 * 送出中 = 忙碌;存完兩顆都停用,焦點留在按下的那顆上(button.tsx 可聚焦的停用)。
 */
export function SaveButtons({ form }: { form: Pick<ReturnType<typeof useFormValidation>, 'submitDisabled' | 'isSubmitting' | 'isDirty' | 'reset'> }) {
  return (
    <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
      <Button type="submit" variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting}>儲存</Button>
      <Button variant="tertiary" disabled={!form.isDirty} onClick={form.reset}>還原</Button>
    </ButtonGroup>
  )
}
