/**
 * @internal — 對話框與側板共用的兩塊:遮罩(`DialogOverlay` / `SheetOverlay`)與說明(`DialogDescription` / `SheetDescription`)。
 * 兩邊本來各寫一份、逐字相同,收在這裡;規格住 `components/Dialog/dialog.spec.md`(遮罩「動畫」、說明「A11y 預設」)。
 */

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { cn } from "@/design-system/lib/utils"
import { named } from "@/design-system/lib/named-component"
import { useComposedRefs } from "@/design-system/lib/compose-refs"
import { modalMaskProps, place } from "@/design-system/lib/overlay-modal-mask"
import { useRegisterDescription } from "@/design-system/lib/overlay-description"
import { surfaceMotion } from "@/design-system/tokens/motion/overlay-motion"

export const ModalOverlay = /* @__PURE__ */ named('DialogOverlay', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={useComposedRefs(ref, place)}
    // 遮罩擋外部指標,畫在遮罩上面的(Toast、使用端疊在遮罩上的元素)照常可點:styles/base.css 認這個標記、不讓 body 變成點不到
    //(lib/overlay-modal-mask.ts;elevation.spec.md「疊放順序」「畫在遮罩上面的就能操作」,2026-12-16 BL-481)
    {...modalMaskProps}
    className={cn(
      "fixed inset-0 z-50 bg-overlay",
      // 遮罩與內容同一組 何時播 / 時長 / 曲線 / 減少動態(dialog.spec.md「動畫」表;motion.spec.md「進出場動畫 token」表 `--motion-duration-surface` 那列)
      surfaceMotion,
      "data-[state=closed]:fade-out-0 not-data-[state=closed]:fade-in-0",
      className,
    )}
    {...props}
  />
)))

export const ModalDescription = /* @__PURE__ */ named('DialogDescription', /* @__PURE__ */ React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => {
  // 向內容元件登記「有說明」:沒有任何說明時它不寫 aria-describedby(lib/overlay-description.ts)
  useRegisterDescription()
  return (
    <DialogPrimitive.Description
      ref={ref}
      // title → description 間距 canonical:標題是 body-lg(16)+ desc body(14)→ reading-lg token
      // (label tier 決定 token 選擇;item-anatomy Family 2 reading-family token 對照表)
      className={cn("mt-[var(--item-gap-label-desc-reading-lg)] text-body text-fg-secondary break-words", className)}
      {...props}
    />
  )
}))
