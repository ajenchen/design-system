import * as React from 'react'
import { cn } from '@/lib/utils'

// 範例區段的標題與說明(2026-12-11 BL-024 DT6 由 ./tutorial-page.tsx 搬出,定義一字未改;tutorial-page 照舊轉出)。
// 本檔只匯入 react 與 cn:元件資料夾裡非 story 的 `_*.tsx`(例:Field/_field-contract-probes.tsx)匯入它時,
// tsc 只多替這一支產型別宣告,不會把 tutorial-page 與它匯入的 storybook 套件一起帶進套件(同 Field/_demo-reading-context.tsx 檔頭的顧慮)。

/**
 * 範例區段的標題(2026-10-27 A4):`text-h6` 半粗體。規則標題、展示頁的範例區段標題、設計規格頁的 `H3` 都是這一個
 * (category-templates.md「教學框的間距與標題」;字重 600:user 2026-10-27 21:31 回「Q2照你建議」③ 維持 600,定案句在 typography.spec.md 字重刻度那句)。
 */
export const SectionTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(function SectionTitle({ className, ...rest }, ref) {
  return <h3 ref={ref} className={cn('text-h6 font-semibold text-foreground', className)} {...rest} /> // @token-registry-ok: 原樣搬自 tutorial-page.tsx(BL-024 DT6);text-h6 不帶字重(packages/design-system/src/tokens/typography/typography.css 檔頭「font-weight 永遠由使用端疊加」),600 是教學頁規則標題的定案字重(packages/design-system/src/tokens/typography/typography.spec.md 字重刻度那句),拿掉會變 400
})

/** 範例區段的說明:`text-caption` + `text-fg-muted`(color.spec.md「文字 / Icon 層級」caption 列),最寬 720px。 */
export const SectionDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(function SectionDescription({ className, ...rest }, ref) {
  return <p ref={ref} className={cn('text-caption max-w-[720px] text-fg-muted', className)} {...rest} />
})
