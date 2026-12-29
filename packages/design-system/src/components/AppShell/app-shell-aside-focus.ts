/**
 * @internal Right panel 收起時的焦點歸還(只給 `app-shell.tsx` 用,不進 index)。
 * 規則住 `./app-shell.spec.md`「Right panel」:還給開啟者,開啟者不在了 → `#app-shell-main`。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { captureFocusOrigin, rememberOpener, returnFocusToOpener } from '@/design-system/lib/overlay-focus-return'

type OpenerRef = React.MutableRefObject<ReturnType<typeof rememberOpener> | null>

/** 使用者要求 Right panel 的那一刻記開啟者;在面板裡換內容不算新的開啟者。 */
export function recordAsideOpener(openerRef: OpenerRef): void {
  const origin = captureFocusOrigin()
  if (origin?.closest('aside[data-app-shell-panel="right"]')) return
  openerRef.current = rememberOpener(origin)
}

/** 收起那一刻的開啟者(開著時換內容會換人,所以不能在掛上時先抄一份) */
const latestOpener = (openerRef: OpenerRef | undefined) => openerRef?.current?.()

/** 放在 `<aside>` 裡:面板拿掉之前還看得到焦點在不在裡面,拿掉之後才還。焦點在別處時不搬。 */
export function AsideFocusReturn({ asideId, openerRef }: { asideId: string; openerRef: OpenerRef | undefined }) {
  useLayoutEffect(() => {
    const aside = document.getElementById(asideId)
    return () => {
      if (!aside?.contains(document.activeElement)) return
      const opener = latestOpener(openerRef)
      // 微任務 = 這一次 commit 做完;嚴格模式的模擬卸載不會真的拿掉面板,不還
      queueMicrotask(() => {
        if (aside.isConnected) return
        const main = document.getElementById('app-shell-main')
        returnFocusToOpener(new Event('ds.asideCloseAutoFocus', { cancelable: true }), opener, { noTrigger: true, modal: true, fallback: () => main })
        // 開啟者還在文件裡但此刻接不住焦點(被收起、停用)
        if (document.activeElement === document.body) main?.focus({ preventScroll: true })
      })
    }
  }, [asideId, openerRef])
  return null
}
