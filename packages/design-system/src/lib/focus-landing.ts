/**
 * @internal — 「失焦就把自己卸載」的欄位:等焦點落到下一個元素,才卸載(2026-12-22)。
 *
 * 滑鼠點下一欄時,瀏覽器先發 blur、再把焦點給點到的那一個。在 blur 當下就把輸入框拿掉,對話框的焦點鎖
 * (Radix FocusScope 的 MutationObserver:有節點被移除、焦點又在 body → 聚焦外框)會搶在中間把焦點放到對話框外殼,
 * 點的那一欄就拿不到焦點。先等 focusin 再換,焦點已經在下一欄,焦點鎖不動作。
 * 值照樣當下提交,只有「切回檢視」晚這一步。
 *
 * 消費者:`components/LinkInput/link-input.tsx`、`components/InlineEdit/inline-edit.tsx`、`components/DatePicker/date-picker.tsx`(收清除 ×)。
 */
export function afterFocusLands(next: EventTarget | null | undefined, run: () => void): void {
  // 沒有下一個元素(點空白、切視窗)→ 沒有焦點要等
  if (!(next instanceof Element)) { run(); return }
  const doc = next.ownerDocument
  const finish = () => {
    doc.removeEventListener('focusin', finish, true)
    window.clearTimeout(timer)
    run()
  }
  doc.addEventListener('focusin', finish, true)
  // 下一個元素沒收下焦點(這一下之間被停用 / 拿掉)→ 這一輪事件派送完就換,不卡在編輯
  const timer = window.setTimeout(finish, 0)
}
