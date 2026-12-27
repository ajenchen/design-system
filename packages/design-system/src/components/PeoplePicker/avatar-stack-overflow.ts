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

import { flushSync } from 'react-dom'
import { isUnfolded } from '@/design-system/components/OverflowIndicator/overflow-tag-list'
import { AVATAR_STACK_OVERLAP_PX } from '@/design-system/components/Avatar/avatar'
import { canShare, capWrapped, dropShare, inFlow, rowsAround, setFillFloor, takeShare, under, watchBeside, watchTyped } from '@/design-system/lib/hug-room'
import { FIT_EPSILON_PX, keepTyping, layoutBorderBox, layoutContentInlineSize, layoutOuterInlineSize } from '@/design-system/lib/layout-box'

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

/** 依內容寬(`width="hug"` → `w-fit`,field-wrapper.tsx `fieldWrapperStyles`)的欄位外框;使用端用 className 改成別的寬時 class 已被合併掉,就不算 */
const hugWrapperOf = (slot: HTMLElement): HTMLElement | null => {
  const wrapper = slot.closest<HTMLElement>('[data-field-mode]')
  return wrapper?.classList.contains('w-fit') ? wrapper : null
}

/** 欄位外框裡、頭像那一格以外的東西(連間隔)現在共多寬。它們都不縮,所以這個數字不隨畫了幾顆變 */
const besideSlotPx = (wrapper: HTMLElement, slot: HTMLElement): number => {
  const gap = parseFloat(getComputedStyle(wrapper).columnGap) || 0
  return inFlow(wrapper).reduce((sum, el) => (el === slot ? sum : sum + layoutBorderBox(el).width + gap), 0)
}

/** 讀這一刻的版面,回傳要寫的(沒有就不回)。讀跟寫分開:很多個一起走時先全部讀完、再一起寫,瀏覽器只排版一次(依內容寬的要先寫才量得到,讀的時候就寫) */
export type Read = () => (() => void) | void
/** 頭像那一格,與怎麼算 */
export type Stack = [slot: HTMLElement, read: Read]
const goAll = (reads: Read[]): void => { reads.map((read) => read()).forEach((write) => write?.()) }

/** 這次畫面更新掛上的:insertion effect 登記,那時還沒有元素;鍵 = 畫面上的 `data-stack-id` */
const joining = new Map<string, (el: HTMLElement) => Stack | undefined>()
/** 登記過、一起算好了的那一格 */
const joined = new WeakSet<HTMLElement>()
export const joinStack = (id: string, of: (el: HTMLElement) => Stack | undefined): (() => void) => {
  joining.set(id, of)
  return () => { joining.delete(id) }
}
/** 第一個跑到的 layout effect 替大家一起算,外層的 layout effect 看到的一樣是定案的樣子 */
const arrive = (el: HTMLElement): void => {
  if (joining.size) goAll([...(el.getRootNode() as Document | ShadowRoot | Element).querySelectorAll<HTMLElement>('[data-stack-id]')].flatMap((each) => {
    // 那一列的「+N」還沒收好的(外層寬由內容決定,`overflow-tag-list.tsx` 整批退回)留給它自己量:現在量到的是全部撐開的寬,同頁有沒有別人就畫得不一樣
    const id = each.dataset.stackId!, stack = !isUnfolded(each.querySelector<HTMLElement>('[data-overflow-list]')) && joining.get(id)?.(each)
    joining.delete(id)
    return stack ? (joined.add(stack[0]), stack[1]) : []
  }))
}

/** 一個元素可以有好幾個在看:同一個父層放兩疊頭像,看的是同一個父層 */
const fills = new Map<Element, Set<Read>>()
let fillSizes: ResizeObserver | undefined
/** 填滿寬、旁邊沒有別的欄位的(表單、清單裡幾十個)共用一個觀察:一次改很多個的寬時一次收齊,一起量、只重畫一次 */
const watchFill = (read: Read, els: (Element | null)[]): (() => void) => {
  if (typeof ResizeObserver === 'undefined') return () => {}
  fillSizes ??= new ResizeObserver((entries) => {
    const stale = new Set(entries.flatMap(({ target }) => [...(fills.get(target) ?? [])]))
    if (!stale.size) return
    flushSync(() => goAll([...stale]))
    layoutBorderBox(entries[0].target) // 當場排完版(同 lib/hug-room.ts `watchBeside`)
  })
  for (const el of els) if (el) { fills.set(el, (fills.get(el) ?? new Set()).add(read)); fillSizes.observe(el) }
  return () => { for (const el of els) if (el && fills.get(el)?.delete(read) && !fills.get(el)!.size) { fills.delete(el); fillSizes!.unobserve(el) } }
}

/**
 * 掛上時跟大家一起算,之後看著會改變「放得下幾顆」的元素,回傳停止函式。每一種都看頭像那一格:欄位裡多一個轉圈,外框不變、只有這一格變窄(2026-12-26 BL-1312;修前最後一顆壓到轉圈)。
 * 依內容寬再看外框(轉圈不見時這一格不變、外框變窄)、它的容器(空間回來)與同排的東西(標題換長短、多一顆按鈕)。外框與這一格的寬跟著畫了幾顆變,但只拿來叫醒:
 * 算的是容器寬與同排的東西,同樣的輸入同樣的答案,不會一直來回。
 */
export function watchStackRoom(slot: HTMLElement, read: Read, mirror?: Element | null, ...also: (Element | null)[]): () => void {
  arrive(slot)
  if (!joined.delete(slot)) goAll([read]) // 沒有跟大家一起登記到(開發時的嚴格模式會把這一段收掉再跑一次)
  // 收尾時可能已經換成填滿寬、這一格也離開頁面了,現在就記住寫過寬的是哪一個
  const frame = slot.closest<HTMLElement>('[data-field-mode]'), wrapper = hugWrapperOf(slot), els = [slot, wrapper, mirror ?? null, ...also]
  const refit = () => flushSync(() => goAll([read])) // 外框這一格就換了寬,畫幾顆不能等到下一格
  const alone = !frame || !wrapper && (!canShare(frame) || rowsAround(frame)[0].querySelectorAll('[data-field-mode]').length < 2)
  const unwatch = alone ? watchFill(read, els) : watchBeside(wrapper, refit, ...els), unwatchTyped = watchTyped(mirror, refit)
  return () => { unwatchTyped(); unwatch(); releaseStackClaim(slot, frame) }
}

/** 表格格子的寬 = 欄寬,不必寫下限 */
const inCell = (el: Element) => el.closest('[data-column-id]') !== null

/** 頭像那一格以外的寬:內距、箭頭、清除鈕、間隔 */
const chromePx = (wrapper: HTMLElement, slot: HTMLElement) =>
  besideSlotPx(wrapper, slot) + layoutOuterInlineSize(slot) - layoutContentInlineSize(slot) + layoutBorderBox(wrapper).width - layoutContentInlineSize(wrapper)

/** 擠的時候可以用掉多寬:箭頭前的間隔 8px;沒有箭頭 = 右內距 12px,留 1px */
const sparePx = (frame: HTMLElement) => (inFlow(frame).length > 1 ? 8 : 11)

/** 把一個寬收進使用端自己寫的最小、最大寬(px;寫在 class 或 `style` 都算)。先放掉 `holdWidth` 寫的再呼叫 */
const withinOwn = (wrapper: HTMLElement, width: number): number => {
  const { minWidth, maxWidth } = getComputedStyle(wrapper)
  return Math.max(parseFloat(minWidth) || 0, maxWidth.endsWith('px') ? Math.min(width, parseFloat(maxWidth)) : width)
}

/** 固定外框的寬,沒給 = 放掉。寫 `*-inline-size`:使用端寫在同一個 `style` 上的 `min-width`、`max-width` 不會被蓋掉或清掉 */
const holdWidth = (wrapper: HTMLElement, width?: number) => {
  wrapper.style.minInlineSize = wrapper.style.maxInlineSize = ''
  if (width !== undefined) wrapper.style.minInlineSize = wrapper.style.maxInlineSize = `${withinOwn(wrapper, width)}px`
}

/** 依內容寬的多人欄位只有 0 或 1 個人(字會自己截斷):一樣跟同排的一起分寬,箭頭才留在框內。表格格子裡的不必;填滿寬的最窄寬由 PeoplePicker 畫的時候就給 */
export function soleStack(wrapper: HTMLElement): Stack | undefined {
  const slot = wrapper.querySelector<HTMLElement>(':scope > .flex-1')
  if (!slot || inCell(slot) || !hugWrapperOf(slot)) return undefined
  const hold = () => keepTyping(() => {
    holdWidth(wrapper)
    if (!canShare(wrapper)) {
      dropShare(wrapper)
      if (capWrapped(wrapper)) setFillFloor(wrapper, chromePx(wrapper, slot) + AVATAR_STACK_AVATAR_PX.md)
      return
    }
    let full = 0
    // 還沒選人的只有提示字:跟只有一個標籤的一樣,最少留一個字寬,再不夠連那個字也讓,不跟旁邊那一位的頭像搶
    const face = !!slot.querySelector('[data-avatar-size]')
    const share = takeShare(wrapper, () => {
      const was = wrapper.style.cssText
      wrapper.style.cssText += ';width:max-content;flex:none;max-inline-size:none' // 整個寫全要多寬,不看這一排現在多寬
      full = layoutBorderBox(wrapper).width
      wrapper.style.cssText = was
      full = withinOwn(wrapper, full)
      return [withinOwn(wrapper, Math.min(full, chromePx(wrapper, slot) + (face ? AVATAR_STACK_AVATAR_PX.md : parseFloat(getComputedStyle(slot).fontSize)))), full]
    }, 0, face || 'text')
    holdWidth(wrapper, Math.min(full, share))
  })
  return [slot, hold]
}

/** 幾個圓疊起來多寬 */
const circlesPx = (avatarPx: number, circles: number) => avatarPx + (avatarPx - AVATAR_STACK_OVERLAP_PX) * (circles - 1)

/** 拿掉 `measureStackAvailablePx` 寫上的寬:人數變成一個(頭像 + 名字)、模式換了,就不再是頭像堆疊 */
const releaseStackClaim = (slot: HTMLElement, wrapper: HTMLElement | null) => {
  if (!wrapper) return
  slot.style.overflow = ''
  holdWidth(wrapper)
  dropShare(wrapper)
}

/**
 * 頭像堆疊「被分配到的寬」—— **不隨畫了幾顆變**(view 與 edit 兩條路徑共用這一支,2026-10-28 前 edit 另量自己那一格)。
 *
 * 填滿寬與固定寬:外框的寬由外層決定,這一格自己的內容寬就是答案。
 *
 * 依內容寬(`width="hug"`)的欄位外框是 `w-fit`,寬度由內容決定:量外框、或量外框裡那一格,都是在量自己的輸出 ——
 * 少畫一顆 → 變窄 → 再少畫一顆,最後停在「1 顆 + +N」(2026-09-07 B1、r-F3 缺陷 K)。所以只看外層給的寬:
 *     可用寬 = 外框所在容器的內容寬 − `chromePx`(內距、箭頭、清除鈕、間隔,每次當場加總,都不隨畫幾顆變)
 * 跟標題、按鈕、另一個多人欄位同一橫排時,先由 `takeShare` 跟同排的分,再決定畫幾顆,外框的寬也由這裡寫。
 *
 * 「這一格的內容寬」扣掉它自己的 padding(編輯態那一格帶焦點框的留位內距)。
 * 欄位內搜尋時,打的字(`mirror` = 量它多寬的那一格)也佔這一格:依內容寬的連它一起跟同排要寬,要得到就變寬、不收頭像;回傳的寬包含它。
 * 回 0 = 藏著、版面還沒好(呼叫端不要拿 0 去算,會鎖進收縮態)。第二個 = 還要寫什麼。
 */
export const measureStackAvailablePx = (...args: Parameters<typeof stackPx>): [px: number, write?: () => void] => keepTyping(() => stackPx(...args))
function stackPx(slot: HTMLElement, total: number, avatarPx: number, mirror?: Element | null): [px: number, write?: () => void] {
  const wrapper = hugWrapperOf(slot), typed = mirror ? layoutBorderBox(mirror).width : 0
  const lend = (frame: HTMLElement) => (mirror?.textContent?.trim() ? 0 : sparePx(frame)) // 箭頭前的空隙只借給頭像;輸入框伸不進去,打了字再借,字會被切掉
  if (!wrapper) {
    // 版面盒(lib/layout-box.ts,2026-11-29 BL-040):Dialog 開場縮放時量畫面上的寬會偏小、少畫頭像。
    // 排出來了但沒有位(窄到只剩內距與箭頭)= 1:全部收成「+N」,不是「版面還沒好」
    const width = slot.getClientRects()[0] ? Math.max(1, layoutContentInlineSize(slot)) : 0, frame = slot.closest<HTMLElement>('[data-field-mode]')
    if (!frame || inCell(slot)) return [width]
    // 跟標題、按鈕同排:多用掉空隙就能多露的才用,跟依內容寬同一條(BL-1297)
    const shown = (px: number) => getAvatarStackVisibleCount({ availablePx: px - typed, total, avatarPx })
    const squeezed = width + lend(frame), squeeze = canShare(frame) && shown(squeezed) > shown(width)
    return [squeeze ? squeezed : width, () => { slot.style.overflow = squeeze ? 'visible' : '' }]
  }
  const container = wrapper.parentElement ?? (wrapper.getRootNode() as ShadowRoot).host as HTMLElement // 直接掛在 ShadowRoot 底下
  // 容器還沒有寬 = 版面沒好(包在另一排裡的那一排可能只是被壓到沒有寬,看最外面那一排)
  if ((rowsAround(wrapper)[0] ?? container).clientWidth <= 0) return [0]
  if (total > 1 && canShare(wrapper, 1)) {
    // 欄位完整是前提,不夠的寬由標題讓
    const chrome = chromePx(wrapper, slot) + typed, spare = lend(wrapper)
    holdWidth(wrapper)
    const share = takeShare(wrapper, () => Array.from({ length: total + 1 }, (_, circles) => withinOwn(wrapper, chrome + circlesPx(avatarPx, circles || 1))), spare, true)
    const circles = Math.min(total, getAvatarStackVisibleCount({ availablePx: share - chrome + spare, total, avatarPx }) + 1)
    holdWidth(wrapper, Math.min(share, chrome + circlesPx(avatarPx, circles)))
    slot.style.overflow = 'visible' // 編輯態那一格原本會裁切:用掉空隙時,最後那顆圓不該被削掉一邊
    return [circlesPx(avatarPx, circles) + typed]
  }
  releaseStackClaim(slot, wrapper)
  const room = () => Math.max(0, layoutContentInlineSize(container) - chromePx(wrapper, slot))
  // 可以換行的一塊:先撐到它最寬再量,不然量到的是自己現在畫了幾顆
  if (!capWrapped(wrapper)) return [room()]
  setFillFloor(wrapper, chromePx(wrapper, slot) + avatarPx)
  capWrapped(wrapper)
  return [under(container, ';flex:none;width:100%', room)]
}
