// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#WithTabsInHeader
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import type { useFormValidation } from '@/design-system/components/Field/use-form-validation'
import { SurfaceFooter } from '@/design-system/patterns/overlay-surface/overlay-surface'

type SaveForm = { form: Pick<ReturnType<typeof useFormValidation>, 'submitDisabled' | 'isSubmitting' | 'isDirty' | 'reset'> }

/**
 * 「儲存 / 還原」那一對,放哪看它管多大一塊(規則:components/Dialog/dialog.spec.md「Footer 按鈕」):
 * - `SaveButtons`:只管區塊裡的一部分(設定的某一頁、頁面裡的一張表單)→ 放在 `<form>` 裡、緊接在欄位下方、靠左。
 *   欄位 → 按鈕 = loose × 2(tokens/layoutSpace/layoutSpace.spec.md 規則 3「組 ↔ 組」)。
 * - `SaveFooter`:管整個區塊(並排面板、右側面板)→ 那個區塊的頁尾、靠右、儲存最右;表單在頁尾外面,用 `formId` 指過去,欄位裡按 Enter 也送出。
 * 還原 = 回到上次儲存的值。沒改過時兩顆都停用;送出中 = 忙碌;存完焦點留在按下的那顆上(button.tsx 可聚焦的停用)。
 *
 * ── 消費的 SSOT ──
 * - 規格:components/Dialog/dialog.spec.md「Footer 按鈕」(放哪、存完關不關、還原叫什麼)、tokens/layoutSpace/layoutSpace.spec.md 規則 3(離欄位多遠)
 * - 元件:Button / ButtonGroup、patterns/overlay-surface 的 SurfaceFooter、Field 的 useFormValidation(什麼時候停用)
 */
export function SaveButtons({ form }: SaveForm) {
  return (
    <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
      <Button type="submit" variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting}>儲存</Button>
      <Button variant="tertiary" disabled={!form.isDirty} onClick={form.reset}>還原</Button>
    </ButtonGroup>
  )
}

export function SaveFooter({ form, formId }: SaveForm & { formId: string }) {
  return (
    <SurfaceFooter>
      <Button variant="tertiary" disabled={!form.isDirty} onClick={form.reset}>還原</Button>
      <Button type="submit" form={formId} variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting}>儲存</Button>
    </SurfaceFooter>
  )
}
