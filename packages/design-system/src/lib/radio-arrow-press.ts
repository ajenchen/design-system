/**
 * @internal — 單選的圓:按一下方向鍵,移到就選到、只選一次,不管放開得多快、裝到哪一版 Radix(BL-1450)。規則住 `components/RadioGroup/radio-group.spec.md`「A11y 預設」。
 *
 * Radix 把焦點移到下一個圓是 setTimeout。@radix-ui/react-radio-group 1.5.6 的圓只在「方向鍵還按著」時才跟著選
 * (`if (isArrowKeyPressedRef.current) ref.current?.click()`,任何一次 keyup 就清掉)→ 頁面忙、放開比計時器先處理到,焦點走了、值沒變。
 * 1.5.8 改成一律選(`onRovingFocus` → `ref.current?.click()`)。使用端照範圍兩種都裝得到,所以不猜它會不會選:
 * 焦點到了之後看這一下有沒有人點過那個圓,沒有才補點一次。
 *
 * 接點:每一個直接用 Radix 單選群組的地方把 `trackArrowPress` 接在群組的 onKeyDown(RadioGroup、DataTable 的單選列);
 * 圓(`RadioGroupItem`)的 onFocus 呼叫 `chooseAfterArrow`。
 */

import type * as React from 'react'

let press: { group: Element } | null = null

/** 接在群組上(冒泡),排在圓自己那支移焦點的計時器之後:焦點移完就不再管,之後的滑鼠、Tab 聚焦照舊 */
export function trackArrowPress(e: React.KeyboardEvent) {
  // 只認按在圓上的:組裡「其他」輸入框的方向鍵是移游標,跟選哪一個無關
  if (!e.key.startsWith('Arrow') || (e.target as Element).getAttribute('role') !== 'radio') return
  const group = e.currentTarget, doc = group.ownerDocument
  const mine = { group }
  press = mine
  // 連按時,前一下的收尾不動後一下
  const end = () => { if (press === mine) press = null }
  // 焦點還沒移,使用者就在同一組裡按了滑鼠:最後選的是滑鼠那一個,方向鍵這一下作廢
  const pointer = (p: Event) => { if (group.contains(p.target as Node)) end() }
  doc.addEventListener('pointerdown', pointer, true)
  setTimeout(() => {
    doc.removeEventListener('pointerdown', pointer, true)
    end()
  })
}

/** 圓聚焦時呼叫:是方向鍵帶來的、Radix 沒選,就選它。Radix 自己的那一支排在這次聚焦的後面,所以先聽著、全部跑完(微任務)才看 */
export function chooseAfterArrow(radio: HTMLElement) {
  // 只管同一組:焦點還沒移就按 Tab,會先落在下一組的圓上
  if (!press?.group.contains(radio)) return
  let chosen = false
  const hear = () => { chosen = true }
  radio.addEventListener('click', hear)
  queueMicrotask(() => { radio.removeEventListener('click', hear); if (!chosen) radio.click() })
}
