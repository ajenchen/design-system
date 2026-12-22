/**
 * @internal ⌘. / Ctrl+. 開關 Right panel(只給 `app-shell.tsx` 用,不進 index)。
 * 規則住 `./app-shell.spec.md`「Keyboard shortcuts」;⌘B 由 Sidebar 自己登記,不在這裡重複。
 */
import * as React from 'react'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { isBehindModal } from './modal-background'

export function useAsideShortcut(rootRef: React.RefObject<HTMLElement | null>, open: boolean, setOpen: (open: boolean) => void): void {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 輸入法組字中、modal 開著時不接(與 Sidebar ⌘B 同兩條;判準 lib/ime-composition.ts、./modal-background.ts)
      if (isImeComposing(e)) return
      if (e.key === '.' && (e.metaKey || e.ctrlKey) && !isBehindModal(rootRef.current)) {
        e.preventDefault()
        setOpen(!open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen, rootRef])
}
