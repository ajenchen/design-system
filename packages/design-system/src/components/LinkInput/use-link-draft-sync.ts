// @internal — LinkInput 自己用的 hook(草稿跟外部值同步 + 鍵盤結算後的焦點歸還);不隨 index.ts re-export 進 npm public surface。
import * as React from 'react'

export interface LinkDraftSyncOptions {
  value: string | null | undefined
  /** 這個值會不會畫成連結(= 輸入框會卸載) */
  valueIsLink: boolean
  /** 變成不能編輯 → 草稿與錯誤當下放棄:輸入框換掉時瀏覽器不送失焦(Field/field-controls.spec.md「Mode — 表單三態」) */
  isEditable: boolean
  editing: boolean
  setEditing: (editing: boolean) => void
  setTyping: (typing: boolean) => void
  setLocalValue: (draft: string) => void
  localError: boolean
  setLocalError: (invalid: boolean) => void
  inputRef: React.RefObject<HTMLInputElement | null>
  pencilRef: React.RefObject<HTMLButtonElement | null>
}

/**
 * 鍵盤結算(Enter 提交 / Esc 取消)後焦點去哪(同 InlineEdit「退出 edit 態(focus 分流)」):結算讓輸入框卸載(切回連結狀態)時,
 * 焦點本來會掉到 body → 交給鉛筆(編輯入口);輸入框還在(網址無效 / 清空)就留在輸入框。只在焦點真的掉了才接手,焦點已被別處接走不搶。
 * 2026-10-01 前 Enter 走 blur、Esc 後焦點掉到 body(實測);同日第一版在 keydown 當下同步聚焦鉛筆、沒 preventDefault,
 * 同一下 Enter 的 keypress 落到鉛筆上又把編輯打開 —— 現改走 Field/field-edit-keys.ts(它會 preventDefault),焦點在 commit 之後才搬。
 *
 * @returns `returnFocusRef`:「這一下結算完,焦點要還給鉛筆」的旗標;由結算的那一刻設定,自己離開欄位時作廢。
 *          `baseRef`:`text` = 上次換進框裡、或上次提交的字,框裡跟它一樣 = 使用者沒在改;`held` = 正在改時到的新值還沒換進框裡
 */
export function useLinkDraftSync({ value, valueIsLink, isEditable, editing, setEditing, setTyping, setLocalValue, localError, setLocalError, inputRef, pencilRef }: LinkDraftSyncOptions): { returnFocusRef: React.MutableRefObject<boolean>; baseRef: React.MutableRefObject<{ text: string; held: boolean }> } {
  const returnFocusRef = React.useRef(false)
  const baseRef = React.useRef({ text: value ?? '', held: false })

  React.useEffect(() => {
    if (!returnFocusRef.current || editing) return
    returnFocusRef.current = false
    const active = document.activeElement
    if (active && active !== document.body && active.isConnected) return
    pencilRef.current?.focus()
  })

  // 外部值變了 → 草稿與錯誤一起換掉:紅框說的是舊草稿,不是新的值(link-input.spec.md「錯誤說明」何時出現)。
  // 正在改字時草稿優先,新值是連結也不把輸入框換掉;還沒改字就換成新值、留在編輯(同 DatePicker 可打字的那一格)。
  // 例外 = 打錯後已經離開欄位,那份草稿沒有人在改,新的值照收、退出編輯。
  // 排在上面「焦點接手」之後:焦點還在輸入框、而新的值會切回連結狀態(輸入框卸載)時,留給重畫後的那一次接手
  const syncedValueRef = React.useRef(value)
  React.useEffect(() => {
    const changed = syncedValueRef.current !== value
    syncedValueRef.current = value
    const frame = inputRef.current?.parentElement
    const focused = !!frame?.contains(frame.ownerDocument.activeElement)
    if (changed && focused && !localError) {
      if (inputRef.current?.value !== baseRef.current.text) { baseRef.current.held = true; return }
      if (editing) { baseRef.current.text = value ?? ''; setLocalValue(value ?? ''); return }
    }
    if (isEditable && editing && !(changed && localError && !focused)) return
    if (localError && focused && valueIsLink) returnFocusRef.current = true
    baseRef.current = { text: value ?? '', held: false }
    setLocalValue(value ?? '')
    setLocalError(false)
    setEditing(false)
    setTyping(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- localError 只在值變了 / 退出編輯那一刻讀:剛驗出不合法那一次不是「外部值變了」(2026-12-22 新增)
  }, [value, editing, isEditable])

  return { returnFocusRef, baseRef }
}
