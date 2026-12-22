/**
 * @internal 「這一區此刻是不是被 modal 擋在背景」—— AppShell 的 ⌘. 與 Sidebar 的 ⌘B 共用這一個判斷,不進 index。
 * 規則住 `../Sidebar/sidebar.spec.md`「持久化與快捷鍵」:modal 開著時,背景頁不接快捷鍵。
 *
 * 不能只看 `aria-hidden`:Radix 遇到 `aria-live` 會連同它的祖先一起保留,AI agent 的對話區就是 live 區,
 * 包著它的外殼因此不會被標;並存 modal 保留 AI agent 時也一樣。所以另外直接找開著的對話框。
 */

/**
 * 開著、而且擋住背景的 Dialog / Sheet / FileViewer。錨定浮層(Popover、日曆)的 role 也是 dialog,用 Radix 的定位外殼排除;
 * `modal={false}` 的側板與對話框讓背景照常操作,也不算:一般 modal 時 Radix 把 body 設成點不到,並存 modal 有自己的遮罩,兩者都沒有就是非 modal。
 */
function hasOpenModal(region: Element): boolean {
  const { body } = region.ownerDocument
  if (body.style.pointerEvents !== 'none' && !body.querySelector('[data-coexistence-mask]')) return false
  return Array.from(region.ownerDocument.querySelectorAll('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'))
    // 這一區自己住在對話框裡時,那個對話框不是它的背景擋板
    .some((el) => !el.closest('[data-radix-popper-content-wrapper]') && !el.contains(region))
}

export function isBehindModal(region: Element | null): boolean {
  if (!region) return false
  return !!region.closest('[aria-hidden="true"], [inert]') || hasOpenModal(region)
}
