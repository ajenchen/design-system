/**
 * 頭像堆疊放得下幾顆:檢視(`MultiPersonDisplay`)與編輯(PeoplePicker)共用這一支,表格裡同樣寬的兩格露同樣多顆
 * (2026-05-15,user verbatim「就 A」:兩邊各算各的,同寬的兩格露的顆數不同)。例外:外層比外框寬時,編輯
 * 會先用掉箭頭前的空隙(下方 `spareOf`),檢視沒有箭頭、不用,差幾 px 時編輯可能多露一顆。
 *
 * 算式:頭像與「+N」是同尺寸的圓、疊的量也相同,所以先算這個寬排得下幾個圓;放不下全部時,最後一個圓給「+N」。
 * 寬都是算的,不量畫了幾顆;怎麼跟外層要寬、什麼時候重算,見 lib/hug-room.ts。文字標籤的「+N」另一支(字寬不固定,要量):
 * ../OverflowIndicator/overflow-tag-list.tsx。
 *
 * 對照:MUI Autocomplete limitTags、Ant Select `maxTagCount="responsive"` 都是明講收幾個,不靠裁切;MUI AvatarGroup 的「+N」也是疊在同一排的一個圓。
 */

import { showTags } from '@/design-system/components/OverflowIndicator/overflow-tag-list'
import { AVATAR_STACK_OVERLAP_PX } from '@/design-system/components/Avatar/avatar'
import { put, type RoomEntry } from '@/design-system/lib/hug-room'
import { FIT_EPSILON_PX, layoutBorderBox, layoutContentInlineSize } from '@/design-system/lib/layout-box'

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
  // 「+N」算堆疊裡的一個圓,不算外面多出來的一塊(2026-05-16 user 指出:當成外面多的一塊時,4 人露 4 顆、5 人卻只露 2 顆加「+3」)。
  // 多一個人只會把最後一顆頭像換成「+N」,不會一次少兩顆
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
/** 外層比外框寬(同排有別的東西、格線不只一欄、有左右內距)才用得到右邊的空隙,寫死寬、填滿寬都一樣,同 0.1.0-beta.167。看 `clientWidth`:外層自己的捲軸不算,縮放動畫中也對 */
const isRoomy = (frame: Element): boolean => {
  const row = frame.parentElement
  return !!row && row.clientWidth - layoutBorderBox(frame).width > 1
}
/** 可以用掉多寬:箭頭前的間隔;沒有箭頭 = 右內距,到外框內緣為止(兩個都跟著瀏覽器字級變,所以用量的) */
const spareOf = (frame: Element): number => {
  const { columnGap, paddingRight } = getComputedStyle(frame)
  return parseFloat(inFlow(frame) > 1 ? columnGap : paddingRight) || 0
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
  /** 欄位外框;檢視沒有 */
  const edge = slot.parentElement?.matches('[data-field-mode]:not([data-field-orientation])') ? slot.parentElement : null
  let roomy = false
  return { slot, stack, show, outer: edge && !slot.closest('[data-column-id]') ? edge.parentElement : null, turned: () => isRoomy(edge!) !== roomy, start: () => {
    let typed = 0, spare = 0, chrome: number | null = null
    /** 欄寬帶小數(兩欄平分、百分比寬)時照外框取整的寬算:差不到半 px 就放得下的,不為它多收一顆。沒有外框(檢視)照實際的寬 */
    const nearest = (px: number) => (chrome === null ? px : Math.max(px, Math.round(px + chrome) - chrome))
    const needs = (count: number) => typed + circlesPx(avatarPx, count < total ? count + 1 : total)
    return {
      open() {},
      read() {
        const frame = slot.closest('[data-field-mode]')
        chrome = frame && layoutBorderBox(frame).width - layoutContentInlineSize(slot)
        typed = mirror ? layoutBorderBox(mirror).width : 0
        roomy = !!edge && isRoomy(edge)
        spare = mirror?.textContent?.trim() ? 0 : edge && roomy ? spareOf(edge) : 0 // 只借給頭像;輸入框伸不進去,打了字再借,字會被切掉
      },
      whole: () => needs(total),
      some: () => needs(1),
      least: () => (list ? avatarPx : 0),
      pick(px) {
        // 用掉空隙就全部露得完才用;要收「+N」時只算自己那一格
        const shown = (room: number) => getAvatarStackVisibleCount({ availablePx: room - typed, total, avatarPx }), fits = shown(nearest(px)), squeeze = fits < total && shown(px + spare) === total
        return squeeze ? total : fits
      },
      ask: () => false,
      readPlus() {},
      fold(count, px) {
        if (list) {
          showTags(list, count, total) // 當場收:等重畫之後各自收,一次改很多個的寬時,每一個都逼瀏覽器重排一次
          put(slot, 'min-inline-size', `${avatarPx}px`) // 再窄「+N」也看得到
        }
        // 最後那個圓差一點就完整時用空隙補,不被這一格裁掉一邊
        put(slot, 'overflow', needs(count) > px + FIT_EPSILON_PX && needs(count) <= Math.max(px + spare, nearest(px)) + FIT_EPSILON_PX ? 'visible' : '')
        return new Map<Element, number>(mirror ? [[mirror, typed]] : [])
      },
    }
  } }
}
