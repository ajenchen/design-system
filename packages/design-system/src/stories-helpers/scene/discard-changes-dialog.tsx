// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#WithTabsInHeader
import { useId, useRef, type ReactNode } from 'react'
import { Button } from '@/design-system/components/Button/button'
import {
  Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/design-system/components/Dialog/dialog'

/**
 * 放棄修改的確認框(「離開不儲存」):疊在正在編輯的對話框或側滑面板上,全 DS 的範例共用這一份。
 * 什麼時候跳:改過還沒存就按 ×、Esc、點外面;沒改過、按「取消」、整個對話框只有一個短的控制項都直接關(規則:components/Dialog/dialog.spec.md「還沒存就關」)。
 * 按「取消」焦點回到剛才按的那一顆(DialogContent 預設還給開啟者),修改原樣留著;按「不儲存並…」等它收起(焦點不再鎖在它裡面)才呼叫 onConfirm
 * 做原本那件事,焦點照那件事原本的去處走。children = 後果句,綁成說明(dialog.spec.md「A11y 預設」)。
 * 放在外層的 DialogContent / SheetContent 裡面。介面是別的語言時,四句文字都由呼叫端給。
 *
 * ── 消費的 SSOT ──
 * - 規格:components/Dialog/dialog.spec.md「還沒存就關」(什麼時候問)、「寬度檔位」(只有一件事 → sm)、「A11y 預設」(後果句、從確認框關掉整個對話框)
 * - 元件:Dialog、Button
 */
export function DiscardChangesDialog({
  open, onOpenChange, onConfirm, children, title = '要放棄未儲存的修改?', cancelLabel = '取消', confirmLabel = '不儲存並關閉', portalContainer,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  children: ReactNode
  title?: string
  cancelLabel?: string
  confirmLabel?: string
  /** 外層對話框傳送到指定的容器時,確認框跟著傳(模擬瀏覽器的範例) */
  portalContainer?: HTMLElement | null
}) {
  const confirmed = useRef(false)
  const consequenceId = useId()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        height="hug"
        width="sm"
        portalContainer={portalContainer}
        aria-describedby={consequenceId}
        onCloseAutoFocus={(e) => {
          if (!confirmed.current) return
          confirmed.current = false
          e.preventDefault()
          onConfirm()
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p id={consequenceId} className="text-body">{children}</p>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">{cancelLabel}</Button>
          </DialogClose>
          <Button variant="primary" danger onClick={() => { confirmed.current = true; onOpenChange(false) }}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
