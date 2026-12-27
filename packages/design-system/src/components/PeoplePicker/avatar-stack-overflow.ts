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

import { showTags } from '@/design-system/components/OverflowIndicator/overflow-tag-list'
import { AVATAR_STACK_OVERLAP_PX } from '@/design-system/components/Avatar/avatar'
import { put, type RoomEntry } from '@/design-system/lib/hug-room'
import { FIT_EPSILON_PX, layoutBorderBox } from '@/design-system/lib/layout-box'

/**
 * Pure deterministic visible-count formula for avatar stack with overlap + overflow chip.
 *
 * @param availablePx — Container width available for the entire stack(含 +N chip 預留空間)
 * @param total — Total avatars in selection
 * @param avatarPx — Per-avatar pixel width(包含 ring border)
 * @param overlapPx — Negative margin overlap between siblings(default = `AVATAR_STACK_OVERLAP_PX`,CSS 雙生 `--avatar-stack-overlap`)
 * @returns visible count(0 ≤ visible ≤ total)。若全部 fit 則 visible = total(無 +N chip);否則 visible 為 max fit。
 */
function getAvatarStackVisibleCount({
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
  const slots = 1 + Math.floor((availablePx - avatarPx + FIT_EPSILON_PX) / step)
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

/** 佔位的直屬子元素有幾個 */
const inFlow = (el: Element) => Array.from(el.children).filter((each) => each.getClientRects().length > 0 && getComputedStyle(each).position !== 'absolute').length
/** 跟標題、按鈕同一排,或寫死寬時可以用掉多寬:箭頭前的間隔;沒有箭頭 = 右內距,到外框內緣為止(兩個都跟著瀏覽器字級變,所以用量的)。填滿寬單獨一個、檢視(沒有外框)不用 */
const spareOf = (slot: HTMLElement): number => {
  const frame = slot.parentElement, row = frame?.parentElement
  if (!frame || !row || !frame.matches('[data-field-mode]:not([data-field-orientation])')) return 0
  const { columnGap, paddingRight } = getComputedStyle(frame)
  return frame.style.width || /flex/.test(getComputedStyle(row).display) && inFlow(row) > 1 ? parseFloat(inFlow(frame) > 1 ? columnGap : paddingRight) || 0 : 0
}

/** 幾個圓疊起來多寬 */
const circlesPx = (avatarPx: number, circles: number) => avatarPx + (avatarPx - AVATAR_STACK_OVERLAP_PX) * (circles - 1)

/**
 * 頭像堆疊怎麼算(view 與 edit 兩條路徑共用這一支,步驟見 lib/hug-room.ts `Room`):寬都是算的,不量畫了幾顆 —— 跟著畫了幾顆縮的話,
 * 少畫一顆 → 變窄 → 再少畫一顆,最後停在「1 顆 + +N」(2026-09-07 B1、r-F3 缺陷 K)。
 * `slot` = 頭像那一格;`stack` = 檢視、唯讀那一疊自己。編輯時每一顆都在畫面上(清單的 `[data-overflow-list]`),收起來的藏著。
 * `mirror` = 量欄位內搜尋打的字多寬的那一格:字也佔這一格,頭像不擠到它身上。
 */
export function stackRoom({ slot, stack, total, avatarPx, mirror, show }: { slot: HTMLElement; stack?: HTMLElement; total: number; avatarPx: number; mirror?: Element | null; show: (count: number) => void }): RoomEntry {
  const list = stack ? null : slot.querySelector<HTMLElement>('[data-overflow-list]')
  return { slot, stack, show, start: () => {
    let typed = 0, spare = 0
    const needs = (count: number) => typed + circlesPx(avatarPx, count < total ? count + 1 : total)
    return {
      open() {},
      read() {
        typed = mirror ? layoutBorderBox(mirror).width : 0
        spare = mirror?.textContent?.trim() ? 0 : spareOf(slot) // 只借給頭像;輸入框伸不進去,打了字再借,字會被切掉
      },
      whole: () => needs(total),
      some: () => needs(1),
      least: () => (list ? avatarPx : 0),
      pick(px) {
        // 用掉空隙就全部露得完才用;要收「+N」時只算自己那一格
        const shown = (room: number) => getAvatarStackVisibleCount({ availablePx: room - typed, total, avatarPx }), squeeze = shown(px) < total && shown(px + spare) === total
        return squeeze ? total : shown(px)
      },
      ask: () => false,
      readPlus() {},
      fold(count, px) {
        if (list) {
          showTags(list, count, total) // 當場收:等重畫之後各自收,一次改很多個的寬時,每一個都逼瀏覽器重排一次
          put(slot, 'min-inline-size', `${avatarPx}px`) // 再窄「+N」也看得到
        }
        // 最後那個圓差一點就完整時用空隙補,不被這一格裁掉一邊
        put(slot, 'overflow', needs(count) > px + FIT_EPSILON_PX && needs(count) <= px + spare + FIT_EPSILON_PX ? 'visible' : '')
        return new Map<Element, number>(mirror ? [[mirror, typed]] : [])
      },
    }
  } }
}
