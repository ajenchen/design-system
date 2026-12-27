/**
 * @internal — 單選的圓:按一下方向鍵,移到就選到,不管放開得多快(BL-1450)。規則住 `components/RadioGroup/radio-group.spec.md`「A11y 預設」。
 *
 * Radix 把焦點移到下一個圓是 setTimeout(@radix-ui/react-roving-focus 1.2.6 `setTimeout(() => focusFirst(candidateNodes))`),
 * 圓只在「方向鍵還按著」時才跟著選(@radix-ui/react-radio-group 1.5.6 `if (isArrowKeyPressedRef.current) ref.current?.click()`,
 * 任何一次 keyup 就清掉)。頁面忙、放開比計時器先處理到 → 焦點走了、值沒變。這裡只補那一種:焦點到的時候已經放開過 = Radix 不會選,由圓自己選;
 * 還按著的由 Radix 選,同一下不會選兩次。
 *
 * 接點:每一個直接用 Radix 單選群組的地方把 `trackArrowPress` 接在群組的 onKeyDown(RadioGroup、DataTable 的單選列);
 * 圓(`RadioGroupItem`)的 onFocus 問 `arrowLetGo()`。
 */

import type * as React from 'react'

let press: { up: boolean } | null = null

/** 接在群組上(冒泡),排在圓自己那支移焦點的計時器之後:焦點移完就不再管,之後的滑鼠、Tab 聚焦照舊 */
export function trackArrowPress(e: React.KeyboardEvent) {
  if (!e.key.startsWith('Arrow')) return
  const mine = { up: false }
  press = mine
  const group = e.currentTarget, doc = group.ownerDocument
  const end = () => { if (press === mine) press = null }
  const letGo = () => { mine.up = true }
  // 焦點還沒移,使用者就在同一組裡按了滑鼠:最後選的是滑鼠那一個,方向鍵這一下作廢
  const pointer = (p: Event) => { if (group.contains(p.target as Node)) end() }
  doc.addEventListener('keyup', letGo)
  doc.addEventListener('pointerdown', pointer, true)
  setTimeout(() => {
    doc.removeEventListener('keyup', letGo)
    doc.removeEventListener('pointerdown', pointer, true)
    end()
  })
}

/** 這次聚焦是方向鍵帶來的,而且那一下已經放開(Radix 不會選) */
export const arrowLetGo = () => press?.up === true
