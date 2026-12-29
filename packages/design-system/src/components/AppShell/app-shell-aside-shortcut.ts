/**
 * @internal ⌘. / Ctrl+. 開關 Right panel(只給 `app-shell.tsx` 用,不進 index)。
 * 規則住 `./app-shell.spec.md`「Keyboard shortcuts」;⌘B 由 Sidebar 自己登記,不在這裡重複。
 */
import * as React from 'react'
import { isImeComposing } from '@/design-system/lib/ime-composition'
import { isBehindModal } from './modal-background'

/** `hasAside`:這一頁有沒有給右側面板。沒有就不接也不攔 —— 接了畫面沒有反應,開關卻記成開,換到有面板的頁時面板自己打開 */
export function useAsideShortcut(rootRef: React.RefObject<HTMLElement | null>, hasAside: boolean, open: boolean, setOpen: (open: boolean) => void): void {
  React.useEffect(() => {
    if (!hasAside) return
    const onKey = (e: KeyboardEvent) => {
      // 輸入法組字中、modal 開著時不接(與 Sidebar ⌘B 同兩條;判準 lib/ime-composition.ts、./modal-background.ts)
      if (isImeComposing(e)) return
      // 例外同 ⌘B:焦點在自己的 Menu 浮層裡時照接(它蓋住的是同一個 AppShell,不是別的對話框)
      const inMenuOverlay = e.target instanceof Element && !!e.target.closest('[data-app-shell-panel="menu"]')
      if (e.key === '.' && (e.metaKey || e.ctrlKey) && (inMenuOverlay || !isBehindModal(rootRef.current))) {
        e.preventDefault()
        setOpen(!open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hasAside, open, setOpen, rootRef])
}
