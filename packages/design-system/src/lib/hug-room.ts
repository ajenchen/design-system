/**
 * @internal — 收得起來的一列(標籤、頭像堆疊)露幾個:跟外層永遠要「全部露出來」的寬,分到多寬就露幾個,露幾個不改寬。
 *
 * 表格以外的,放標籤或頭像的那一格不拿內容當寬(`contain: inline-size`),寬由旁邊一個看不見的墊片給(`putWhole`):最多是全部露出來,
 * 最少是最寬的一個加「+N」(外層照這個寬留位給它;欄位自己照樣壓得更窄)。
 * 所以走到同一個寬的路不同,結果也相同;只看自己這一格就夠,外面變了它會跟著變寬變窄。
 * 放不下時框比內容寬,「+N」右邊空一塊,跟填滿寬的欄位一樣。一排裡誰先讓、讓多少是使用端的事。
 * `contain: inline-size` 從 Chrome 105、Firefox 101、Safari 16 起支援(https://developer.mozilla.org/docs/Web/CSS/contain),
 * 比 Tailwind 4 要求的 Chrome 111、Firefox 128、Safari 16.4 舊(https://tailwindcss.com/docs/compatibility),不必另寫退路。
 */

import { flushSync } from 'react-dom'
import { sizeOf } from '@/design-system/lib/in-step'
import { FIT_EPSILON_PX, layoutContentInlineSize, px } from '@/design-system/lib/layout-box'

/** 一列怎麼算。寫跟讀分開:每一步大家都做完才走下一步,瀏覽器排版的次數跟列數無關 */
export interface Room {
  /** 寫:內容換過才做,全部攤開 */
  open?(): void
  /** 讀:每個多寬 */
  read(): void
  /** 全部露出來,這一格要多寬 */
  whole(): number
  /** 最寬的一個加「+N」,這一格要多寬 */
  some(): number
  /** 這一格最窄多寬(「+N」),寫在它的 `min-inline-size` */
  least(): number
  /** 這一格這麼寬,露得了幾個 */
  pick(px: number): number
  /** 寫:還有沒量過的「+N」,先把字改上去;回傳要不要讀 */
  ask?(): boolean
  /** 讀:剛改上去的字多寬 */
  readPlus?(): void
  /** 這一格這麼寬,跟上一次一樣全部露得出來、也不必借右邊的空隙 */
  keeps?(px: number): boolean
  /** 寫:收成這麼多個。回傳裡面要看著的與現在多寬 */
  fold(count: number, px: number): Map<Element, number>
}
/** 掛在畫面上的一列 */
export interface RoomEntry {
  /** 放東西的那一格:量它的內容寬 */
  slot: HTMLElement
  /** 檢視的頭像堆疊沒有欄位外框:墊片放在那一格,這一疊自己不算寬 */
  stack?: HTMLElement
  /** 要不要用右邊的空隙得看外層的(頭像堆疊):也看著外層。欄位寫死寬時,外層變寬變窄,這一格自己不變;答案變了(`turned`)才重算。表格格子的寬 = 欄寬,不必 */
  outer?: Element | null
  turned?: () => boolean
  start: () => Room
  /** 告訴 React 露幾個 */
  show: (count: number) => void
  room?: Room
  /** 上一次算完時這一格多寬、裡面的各多寬:一樣就不重算 */
  px?: number
  /** 上一次算完時的間隔,與這一格自己的內外距 */
  gap?: number
  own?: number
  inside?: Map<Element, number>
  /** 看著的:這一格、外層與裡面的每一個 */
  seen?: Set<Element>
}

/** 一樣就不寫:寫了瀏覽器就得重算樣式 */
export const put = (el: HTMLElement, prop: string, value: string): void => {
  if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value)
}

/** 誰放墊片、誰不算寬。表格格子的寬 = 欄寬,欄位外面的標籤列(輸入盒附件)照排版,都不必 */
const partsOf = ({ slot, stack }: RoomEntry): [host: HTMLElement, held: HTMLElement] | null => {
  if (slot.closest('[data-column-id]')) return null
  return slot.parentElement?.matches('[data-field-mode]:not([data-field-orientation]), [data-overflow-host]') ? [slot.parentElement, slot] : stack ? [slot, stack] : null
}
/**
 * 跟外層要「全部露出來」的寬。墊片的樣式在 Field/field.css,認 `data-field-hidden`(不認行內樣式:認的話整頁每改一次行內樣式都要重查)。
 * 多寬寫在 `grid-template-columns`(這一層是 flex,對它自己沒作用),墊片繼承:不會往下傳到每一顆標籤、頭像
 */
const putWhole = ([host, held]: [HTMLElement, HTMLElement], min: number, px: number, gap: number): void => {
  put(held, 'contain', 'inline-size')
  if (!held.classList.contains('flex-1')) put(held, 'flex', '1 1 0%')
  if (host.dataset.fieldHidden !== `${gap}`) host.dataset.fieldHidden = `${gap}` // 墊片不多佔一道間隔
  put(host, 'grid-template-columns', `minmax(${min}px, ${px}px)`)
}
const dropWhole = ([host, held]: [HTMLElement, HTMLElement]): void => {
  held.style.removeProperty('contain')
  held.style.removeProperty('flex')
  host.removeAttribute('data-field-hidden')
  host.style.removeProperty('grid-template-columns')
  if (host.dataset.overflowHost === '') host.style.removeProperty('min-inline-size')
}

/** 墊片要扣掉的:間隔,與這一格的最窄寬、留位內距、外距(外層本來就算進去了) */
function spacingOf(entry: RoomEntry): Pick<RoomEntry, 'gap' | 'own'> {
  const parts = partsOf(entry)
  if (!parts) return {}
  const [host, held] = parts, cs = getComputedStyle(held), scale = (px(getComputedStyle(host.ownerDocument.documentElement).fontSize) || 16) / 16
  return {
    // 間隔有兩種:寫死 px 的(行內,Combobox 唯讀、停用)照記;跟瀏覽器字級走的換算成字級 16 時的數,field.css 才認得,字級變了也不必重記
    gap: px(host.style.columnGap) || Math.round(px(getComputedStyle(host).columnGap) / scale),
    own: Math.max(held === entry.slot ? entry.room!.least() : 0, px(cs.paddingLeft) + px(cs.paddingRight)) + px(cs.marginLeft) + px(cs.marginRight),
  }
}

function fit(entries: Iterable<RoomEntry>): void {
  const rows = [...entries].flatMap((entry) => {
    // 藏著的(沒打開的分頁)沒有版面:不量、不記。出現時這一格會變寬,那時再算
    if (!entry.slot.getClientRects()[0]) return []
    const fresh = !entry.room
    return [{ entry, fresh, room: (entry.room ??= entry.start()), parts: partsOf(entry), px: 0, count: 0 }]
  })
  for (const { fresh, room } of rows) if (fresh) room.open?.()
  for (const { room, entry } of rows) {
    room.read()
    Object.assign(entry, spacingOf(entry))
  }
  for (const { parts, room, entry } of rows) {
    const { gap = 0, own = 0 } = entry
    const whole = Math.max(0, room.whole() - own)
    if (parts) putWhole(parts, Math.min(whole, Math.max(0, room.some() - own)), whole, gap)
    if (parts?.[1] === entry.slot) put(entry.slot, 'min-inline-size', `${room.least()}px`)
    // 檢視的標籤列沒有外框:包著它的那一層自己只守「+N」,旁邊的欄位才不會被壓扁
    if (parts?.[0].dataset.overflowHost === '') put(parts[0], 'min-inline-size', `${own}px`)
  }
  // 排出來了但沒有位(窄到只剩內距與箭頭)= 1:全部收成「+N」,不是「版面還沒好」
  for (const row of rows) row.px = layoutContentInlineSize(row.entry.slot)
  let asking = rows
  do {
    for (const row of asking) row.count = row.room.pick(Math.max(1, row.px))
    asking = asking.filter(({ room }) => room.ask?.())
    for (const { room } of asking) room.readPlus?.()
  } while (asking.length)
  for (const { entry, room, count, px } of rows) {
    entry.inside = room.fold(count, px)
    entry.px = px
    entry.show(count)
  }
}
/** 在繪製前算完、畫完 */
const run = (entries: Iterable<RoomEntry>): void => flushSync(() => fit(entries))

/** 掛在畫面上的每一列 */
const live = new Set<RoomEntry>()
const watchers = new Map<Element, Set<RoomEntry>>()
let observer: ResizeObserver | undefined
/** 看著這一格、外層與裡面的每一個;已經看著的不再看一次 */
function watch(entry: RoomEntry): void {
  if (typeof ResizeObserver === 'undefined') return // 產品的單元測試沒有它:那裡沒有版面,全部照畫
  const seen = (entry.seen ??= new Set())
  for (const each of [entry.slot, ...(entry.inside?.keys() ?? []), ...(entry.outer ? [entry.outer] : [])]) {
    if (seen.has(each)) continue
    seen.add(each)
    observer ??= new ResizeObserver(onSizes)
    watchers.set(each, (watchers.get(each) ?? new Set()).add(entry))
    observer.observe(each)
  }
}
function onSizes(entries: ResizeObserverEntry[]): void {
  const stale = new Set<RoomEntry>()
  let inner = false
  for (const { target, contentRect: { width } } of entries) if (!(target as HTMLElement).hidden) watchers.get(target)?.forEach((entry) => {
    if (target === entry.outer) return stale.has(entry) || (entry.turned!() && stale.add(entry))
    const own = target === entry.slot
    if (Math.abs(((own ? entry.px : entry.inside?.get(target)) ?? -1) - width) <= FIT_EPSILON_PX) return
    if (own && entry.room?.keeps?.(width)) {
      const now = spacingOf(entry)
      if (now.gap === entry.gap && now.own === entry.own) return void (entry.px = width) // 只是變寬變窄,照樣全部放得下:跟上一次一樣,不重算
    }
    if (!own) entry.room = undefined // 裡面的變寬變窄(字型、密度):每個都重量
    inner ||= !own
    stale.add(entry)
  })
  if (!stale.size) return
  // 收到的是裡面的:收起、放回來的跟它一樣深,看著的每一個都要比;收到的是這一格:裡面的比較深,瀏覽器這一輪還會送,外層比較淺,不會再送。高也要比:欄位收窄,同一排的標題可能少折一行,外層就只有高變
  const was = (inner ? [...watchers.keys()] : [...live].flatMap(({ slot, outer }) => (outer ? [slot, outer] : [slot]))).map((el) => [el, sizeOf(el)] as const)
  run(stale)
  stale.forEach(watch) // 藏著掛上的,打開時才量得到裡面有哪些
  // 收完大小又變的(藏著的第一次量、字變寬):跟剛通知的一樣深,瀏覽器這一輪不會再送,硬等就往頁面丟「ResizeObserver loop」。先不看,下一格再接著看;重看一定再通知一次,不會漏。
  // 差 1/64px 瀏覽器也會通知,不能用容差比
  const moved = was.filter(([el, size]) => sizeOf(el) !== size).map(([el]) => el)
  for (const el of moved) observer!.unobserve(el)
  if (moved.length) requestAnimationFrame(() => { for (const el of moved) if (watchers.has(el)) observer!.observe(el) })
}

/** 這次畫面更新掛上的:insertion effect 登記,那時還沒有元素;鍵 = 畫面上的 `data-overflow-list`、`data-stack-id` */
const joining = new Map<string, (el: HTMLElement) => RoomEntry | undefined>()
const joined = new WeakMap<Element, RoomEntry>()
const idOf = (el: HTMLElement) => el.dataset.stackId ?? el.dataset.overflowList ?? ''
export const joinRoom = (id: string, of: (el: HTMLElement) => RoomEntry | undefined): (() => void) => {
  joining.set(id, of)
  return () => { joining.delete(id) }
}
/**
 * 掛上:第一個跑到的 layout effect 替登記的大家一起算,外層的 layout effect 看到的一樣是定案的樣子。之後看著,回傳停止函式。
 * `mirror` = 欄位內搜尋框的量尺:字一進去就當場重算,在尺寸通知之前。等通知才算的話,旁邊的標題比量尺淺,瀏覽器那一輪送不出去,每打一個字就丟一次「ResizeObserver loop」
 */
export function enterRoom(el: HTMLElement, id: string, of: (el: HTMLElement) => RoomEntry | undefined, mirror?: Element | null): (() => void) | undefined {
  if (!joined.has(el)) {
    joining.set(id, of) // 開發時的嚴格模式會把這一段收掉再跑一次
    const now: RoomEntry[] = []
    for (const each of joining.size > 1 ? (el.getRootNode() as Document | ShadowRoot | Element).querySelectorAll<HTMLElement>('[data-overflow-list], [data-stack-id]') : [el]) {
      const entry = joining.get(idOf(each))?.(each)
      joining.delete(idOf(each))
      if (!entry) continue
      joined.set(each, entry)
      now.push(entry)
    }
    fit(now)
  }
  const entry = joined.get(el)
  joined.delete(el)
  if (!entry) return
  const parts = partsOf(entry), typed = new MutationObserver(() => { entry.room = undefined; run([entry]) })
  if (mirror) typed.observe(mirror, { characterData: true, childList: true, subtree: true })
  live.add(entry)
  watch(entry)
  return () => {
    typed.disconnect()
    live.delete(entry)
    for (const each of entry.seen ?? []) {
      const all = watchers.get(each)
      if (all?.delete(entry) && !all.size) { watchers.delete(each); observer!.unobserve(each) }
    }
    if (parts) dropWhole(parts)
    for (const prop of ['min-inline-size', 'overflow']) entry.slot.style.removeProperty(prop)
  }
}
