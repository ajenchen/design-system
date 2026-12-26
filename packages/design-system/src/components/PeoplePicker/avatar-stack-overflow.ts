/**
 * avatar-stack-overflow — Deterministic SSOT primitive for avatar stack overflow math
 *
 * **2026-05-15 Bug 3 fix(Claude+Codex Step 5 比稿 consensus,user verbatim「就 A」)**:
 *
 * Real root cause of Bug 3「same cell width but different overflow timing per total count」:
 *   1. `useOverflowCount` 在 Combobox 用 DOM `offsetWidth` 量測 + `overflowW = 60` fallback(實際 24px)
 *   2. `overflowEl` 不被 ResizeObserver observe,first calc 用 fallback 後不會 recalc
 *   (1)(2) 在一般文字 Tag 那條路當時沒修,一直留到 2026-10-13 —— DataTable 標籤格一點就變「+2」(待辦 Q1)才在
 *    `../OverflowIndicator/overflow-tag-list.tsx` 拆掉:「+N」恆渲染、量真的寬,也被觀察。頭像堆疊仍走本檔公式。
 *   3. `offsetWidth` 不減 overlap(當時 「-ml-0.5」) → measurement 偏保守
 *   4. **架構違反**:`MultiPersonDisplay` display path 用 canvas-based 算 / Combobox edit path 用 DOM offsetWidth
 *      → 同 cell width 兩 path 不同結果 → user 指出同寬 cell overflow 時間不一樣,SSOT 根本被違反
 *
 * **Fix**(per codex Q3 consensus):抽 pure formula + React hook,view + edit 兩 path **共用**。
 *
 * **Deterministic formula**:
 * ```
 * firstAvatar + (visible - 1) * (avatar - overlap) + overflowChip <= available
 * ```
 * - `firstAvatar`:第一個 avatar 全寬 = `avatarPx`
 * - subsequent items:`avatar - overlap`(stack 「-ml-0.5」 視覺等同 measurement subtract)
 * - `overflowChip`:若有 hidden,留 +N chip 空間;最後一個 visible item 不需留(`remaining === 0`)
 *
 * **Why centralize**:M14 mechanical guard against future drift。`MultiPersonDisplay` +
 * PeoplePicker stack edit + future avatar consumers 都 import 此 helper,不可 copy formula。
 * 對齊 codex「one avatar-stack primitive owns avatarPx, overlapPx, overflowChipPx」directive。
 *
 * **Benchmark cite**(per codex external baseline):MDN flex truncation / MUI Autocomplete
 * limitTags / Ant Select maxTagCount="responsive"(explicit overflow contract,非 incidental clip)/
 * Primer Truncate(parent-constrained max width)。
 */

import { AVATAR_STACK_OVERLAP_PX } from '@/design-system/components/Avatar/avatar'
import { layoutBorderBox, layoutContentInlineSize } from '@/design-system/lib/layout-box'
import { hugFieldRoomPx } from '@/design-system/lib/hug-field-room'

/**
 * Pure deterministic visible-count formula for avatar stack with overlap + overflow chip.
 *
 * @param availablePx — Container width available for the entire stack(含 +N chip 預留空間)
 * @param total — Total avatars in selection
 * @param avatarPx — Per-avatar pixel width(包含 ring border)
 * @param overlapPx — Negative margin overlap between siblings(default = `AVATAR_STACK_OVERLAP_PX`,CSS 雙生 `--avatar-stack-overlap`)
 * @returns visible count(0 ≤ visible ≤ total)。若全部 fit 則 visible = total(無 +N chip);否則 visible 為 max fit。
 */
export function getAvatarStackVisibleCount({
  availablePx,
  total,
  avatarPx,
  // 疊的量只有一個住所:avatar.tsx `AVATAR_STACK_OVERLAP_PX`(2026-09-26 頭像堆疊挖空起)
  overlapPx = AVATAR_STACK_OVERLAP_PX,
  // +N 圓不另收寬度:下面的 slot 公式把它當成跟頭像同尺寸的圓(同形狀 + 同 overlap)。Consumer 必 ensure 視覺 chip wrapper
  // 也套同 `-ml-[var(--avatar-stack-overlap)]` overlap class(Combobox `overflowWrapperClassName`)。
  // (2026-11-15 前另收一個公式從來不讀的 `overflowChipPx`,已拿掉。)
}: {
  availablePx: number
  total: number
  avatarPx: number
  overlapPx?: number
}): number {
  if (total <= 0 || availablePx <= 0) return 0
  // 2026-05-16 真 root cause fix(Claude+Codex Round 2 + user 物理模型 directive):
  //
  // 原 formula 雙態 bug:
  //   1. full-fit 路徑算 fullStack(無 chip space)
  //   2. overflow 路徑重算 remainder(chip 當 24px 額外空間)
  //   兩 path 切換時 visible 跳 2(saw)— 因 chip 不被當「stack 內 1 個圓」,
  //   被當「stack 外額外 chunk」。User 抓 length=4→4、length=5→2+3 = 物理錯。
  //
  // **User 物理模型(對齊 MUI AvatarGroup / Primer AvatarStack / Material idiom)**:
  //   avatar 跟 +N 都是同尺寸圓形 + 同 `--avatar-stack-overlap` overlap → 同 step。空間 W 容
  //   `slots = 1 + floor((W - avatar) / step)` 個圓。total ≤ slots → 全 avatar 無 chip;
  //   total > slots → (slots-1) avatar + 1 chip(共 slots 個圓)。
  //
  // 物理 saw 性質:length 從 slots 跳到 slots+1 時 visible 從 slots 跳到 slots-1
  // = delta 1 avatar(同 slots 個圓,只 swap 最後一個 avatar 變 chip)。對齊 user 直覺。
  const step = avatarPx - overlapPx
  if (step <= 0) return Math.min(total, 1)
  const slots = 1 + Math.floor((availablePx - avatarPx) / step)
  if (slots <= 0) return 0
  if (total <= slots) return total  // 全 fit:每 slot 一個 avatar
  return Math.max(0, slots - 1)  // 超過 slots:slots-1 個 avatar + 1 個 chip(last slot)
}

/**
 * 人員頭像每個尺寸的直徑(px)—— 與 Tag 高度對齊:sm=20px, md/lg=24px(對齊 item-anatomy AVATAR_SIZE.inline)。
 * 這裡是唯一住所:person-display.tsx 的 `AVATAR_PX` 直接指向它(2026-09-27 前兩檔各寫一份,M17)。
 */
export const AVATAR_STACK_AVATAR_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 20,
  md: 24,
  lg: 24,
}

/** 依內容寬(`width="hug"` → `w-fit`,field-wrapper.tsx `fieldWrapperStyles`)的欄位外框;使用端用 className 改成別的寬時 class 已被合併掉,就不算 */
const hugWrapperOf = (slot: HTMLElement): HTMLElement | null => {
  const wrapper = slot.closest<HTMLElement>('[data-field-mode]')
  return wrapper?.classList.contains('w-fit') ? wrapper : null
}

/**
 * 量測要觀察的元素 —— 寬度不隨「畫了幾顆」變的那一個:依內容寬 = 外框所在的容器(外框自己跟著內容縮,看它等於看自己的輸出);
 * 其餘 = 這一格(寬由外層決定)。
 */
export const stackObserveTarget = (slot: HTMLElement): HTMLElement => hugWrapperOf(slot)?.parentElement ?? slot

/**
 * 頭像堆疊畫得下幾顆(其餘收進「+N」)—— 照「被分配到的寬」算,**不隨畫了幾顆變**(view 與 edit 兩條路徑共用這一支,2026-10-28 前 edit 另量自己那一格)。
 *
 * 填滿寬與固定寬:外框的寬由外層決定,這一格自己的內容寬就是答案。
 *
 * 依內容寬(`width="hug"`)的欄位外框是 `w-fit`,寬度由內容決定:量外框、或量外框裡那一格,都是在量自己的輸出 ——
 * 少畫一顆 → 變窄 → 再少畫一顆,最後停在「1 顆 + +N」(2026-09-07 B1 在檢視態拆過;編輯態一直沒拆,r-F3 缺陷 K:
 * 依內容寬的編輯欄位 2 人只剩「+2」、6 人只畫 4 顆)。拆法是找一個不隨內容變的量:
 *     可用寬 = 外框所在容器分得給它的寬(`../../lib/hug-field-room.ts` `hugFieldRoomPx`)− 外框開銷
 *     外框開銷 = 外框現在的寬 − 這一格的內容寬
 * 兩個減數在同一幀量,內容多寡同時影響兩者、相減抵消。這條算式只給依內容寬用:它看不到容器裡其他東西怎麼分空間,
 * 拿去量填滿寬的欄位,容器有內距或同排有標籤時就會多算、把「+N」擠出欄位外。
 *
 * 依內容寬而且畫出來的放得下 → 外框就是那個寬、不再縮(`flex-shrink: 0`):圓不能截斷,外框的 `min-w-0` 會讓它跟會縮的標題照比例一起被壓窄,頭像就凸到欄位外。
 * 連一個「+N」都放不下時照舊可以縮,欄位不超出容器(field-controls.spec.md「寬度軸」)。只有 1 位時畫的是頭像加名字,名字照舊可以省略。
 *
 * 「這一格的內容寬」扣掉它自己的 padding(編輯態那一格帶焦點框的留位內距)。
 * @param reserve 這一格裡要留給別的東西的寬(欄位內搜尋框的量尺)
 * @returns null = 版面還沒好(呼叫端不要拿 0 去算,會鎖進收縮態)
 */
export function fitAvatarStack(slot: HTMLElement, total: number, avatarPx: number, reserve = 0): number | null {
  // 版面盒(lib/layout-box.ts,2026-11-29 BL-040):Dialog 開場縮放時量畫面上的寬會偏小、少畫頭像。
  const wrapper = hugWrapperOf(slot), container = wrapper?.parentElement
  if (layoutContentInlineSize(container ?? slot) <= 0) return null
  if (!wrapper || !container) return getAvatarStackVisibleCount({ availablePx: layoutContentInlineSize(slot) - reserve, total, avatarPx })
  let chrome = 0
  const availablePx = hugFieldRoomPx(container, wrapper, () => (chrome = layoutBorderBox(wrapper).width - layoutContentInlineSize(slot) + reserve) + avatarPx) - chrome
  const visible = getAvatarStackVisibleCount({ availablePx, total, avatarPx })
  const fits = total > 1 && availablePx >= avatarPx
  wrapper.style.flexShrink = fits ? '0' : ''
  // 寬馬上寫下來、不等 React 畫完:同排另一個欄位在同一次更新裡接著量,看到的才不是舊的(不然兩個會一直互相追著變)
  wrapper.style.width = fits ? `${chrome + avatarPx + (Math.min(visible + 1, total) - 1) * (avatarPx - AVATAR_STACK_OVERLAP_PX)}px` : ''
  return visible
}
