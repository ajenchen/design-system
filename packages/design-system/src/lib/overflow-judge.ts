import { readRegionDensity } from '@/design-system/lib/overlay-density'
import { sharedSizes, type Run } from '@/design-system/lib/in-step'

/** `inner` 往外每一層的外框(到 body 底下為止;浮層掛在 body 上,不算) */
function eachRow(inner: Element, tell: (row: HTMLElement) => void) {
  for (let row = inner.parentElement; row && row !== document.body; row = row.parentElement) {
    tell(row)
  }
}

/** 同一輪裡算過的就用算過的。每一排都往外看到最外層:共用的外層各看一次的話,工作跟排數的平方一樣多 */
function oncePerTurn<K, V>(of: (key: K) => V): (key: K) => V {
  const known = new Map<K, V>()
  return (key) => {
    if (!known.has(key)) {
      if (!known.size) queueMicrotask(() => known.clear())
      known.set(key, of(key))
    }
    return known.get(key)!
  }
}
/** 所在那一區的密度。往外找的路共用:自己這一層沒寫就是外面那一層的 */
const densityOf = /* @__PURE__ */ oncePerTurn((el: Element): string =>
  el.parentElement && !el.matches('[data-density],[data-ui-size],[data-layout-space]') ? densityOf(el.parentElement) : JSON.stringify(readRegionDensity(el)))
const offsetWidthOf = (el: Element) => (el as HTMLElement).offsetWidth
/** 一層外框裡有誰、多寬 */
interface Level { row: HTMLElement; kids: Map<Element, number> }
const levelOf = /* @__PURE__ */ oncePerTurn((row: HTMLElement): Level => ({ row, kids: new Map([...row.children].map((kid) => [kid, offsetWidthOf(kid)])) }))
/** 跟記下時比:多了誰、少了誰、誰的寬變了 */
const addedTo = /* @__PURE__ */ oncePerTurn(({ row, kids }: Level) => [...row.children].filter((kid) => !kids.has(kid)))
const goneFrom = /* @__PURE__ */ oncePerTurn(({ kids }: Level) => [...kids].filter(([kid]) => !kid.isConnected))
const resizedIn = /* @__PURE__ */ oncePerTurn(({ kids }: Level) => [...kids].filter(([kid, width]) => offsetWidthOf(kid) !== width))

/**
 * @internal — 照「放得下」的樣子量(BL-1327、BL-1335)。
 * 放不下才出現的(⌄)會擠窄旁邊,放不下就收掉的(尾端的「+」)會讓出寬;拿現在的樣子去判,答案會改變自己的前提:鈕收不掉、同一個寬兩種結果、一直閃。
 * 做法跟工具列收合一樣,不推算、當場量:放不下才出現的先移出版面、收掉的把位置補回去,量完放回,都在同一個工作裡做完,畫面看不到。
 * 誰是出現的、誰是收掉的:樣子一換就跟「放得下」時每一層的鄰居比(`swap`,同一次提交裡叫,之後產品自己增減的不算)。
 * 整頁一起走(`lib/in-step.ts`):全部讀完才全部寫,同一排裡並排的兩組也是一起換回去量。
 * 外框變寬、裡面跟著內容寬不變時沒有人通知,所以有差別的那幾層外框也看著(`onRowResize`)。
 */
function overflowRoom(inner: Element, onRowResize: Run) {
  /** 「放得下」時每一層有誰、多寬 */
  let before = new Map<Element, Level>()
  let extra: HTMLElement[] = []
  /** 有差別的外框 → 那一層收掉了多寬 */
  let rows = new Map<HTMLElement, number>()
  /** 量的時候說放得下、換回去卻放不下的那幾次的寬:同樣的寬不再換回去。旁邊的東西會跟著縮、插槽放不下就變窄時,不記著會一直互換,頁面卡死或每格閃 */
  let doubt = ''
  const refuted = new Set<string>()
  const watch = sharedSizes(onRowResize)
  return {
    /** 現在就是「放得下」的樣子:記下每一層有誰、多寬 */
    remember() {
      before = new Map()
      eachRow(inner, (row) => { before.set(row, levelOf(row)) })
    },
    /** 剛換成「放不下」的樣子 */
    swap() {
      extra = []
      rows = new Map()
      watch.disconnect()
      const differs = (row: HTMLElement, lost: number) => { rows.set(row, (rows.get(row) ?? 0) + lost) }
      eachRow(inner, (row) => {
        const level = before.get(row)
        for (const kid of level ? addedTo(level) : row.children) if (kid instanceof HTMLElement) { extra.push(kid); differs(row, 0) }
      })
      const levels = [...before.values()].filter(({ row }) => row.contains(inner))
      for (const level of levels) for (const [, width] of goneFrom(level)) differs(level.row, width)
      // 多出來的都疊在內容上(箭頭)、也沒有誰拿掉:旁邊還可能只是變窄(同一顆按鈕收掉字)。那一層也看著,不然捲動區跟著內容寬、外框變寬沒有人通知,會一直停在變窄的樣子。
      // 上下疊著的不擠這一排,不算;「⌄」佔位時那一層上面已經看著
      if (extra.every((el) => getComputedStyle(el).position === 'absolute') && ![...rows.values()].some(Boolean)) {
        const { top, bottom } = inner.getBoundingClientRect()
        for (const level of levels) for (const [kid] of resizedIn(level)) {
          const box = kid.getBoundingClientRect()
          if (!kid.contains(inner) && box.top < bottom && box.bottom > top) differs(level.row, 0)
        }
      }
      rows.forEach((_, row) => { watch.observe(row) })
    },
    /** 現在是「放不下」的樣子:換回去量一次 */
    *measure<T>(read: () => T): Generator<void, T> {
      const { scrollLeft } = inner
      const kept = [
        // 先撐住高度:變矮的那一瞬間,捲到底的頁面會被推動
        ...[...rows].map(([row, lost]) => [row, `min-height:${row.offsetHeight}px;padding-inline-end:${parseFloat(getComputedStyle(row).paddingInlineEnd) + lost}px`] as const),
        ...extra.map((el) => [el, 'position:absolute'] as const), // 不用 display:焦點會掉、動畫會重播
      ].map(([el, look]) => [el, el.style.cssText, look] as const)
      yield
      for (const [el, css, look] of kept) el.style.cssText = css + ';' + look
      yield
      const out = read()
      yield
      for (const [el, css] of kept) el.style.cssText = css
      yield
      if (inner.scrollLeft !== scrollLeft) inner.scrollLeft = scrollLeft
      return out
    },
    /** 換回去放不放得下;`widths` = 會影響答案的寬 */
    *fits(widths: string, read: () => boolean): Generator<void, boolean> {
      const fits = !refuted.has(widths) && (yield* this.measure(read))
      doubt = fits ? widths : ''
      return fits
    },
    /** 已經是「放得下」的樣子時,每次實際看到放不放得下都要叫 */
    saw(overflows: boolean) {
      if (doubt && overflows) refuted.add(doubt)
      doubt = ''
    },
    /** 會影響答案的寬(有差別的那幾層,連同裡面每一個)。`room` = 分得到的空間(跟著整層變寬的也算,例:灰底線),`beside` = 旁邊的東西 */
    around() {
      const room: number[] = [], beside: number[] = []
      for (const row of rows.keys()) for (const el of [row, ...row.children]) {
        const { offsetWidth } = el as HTMLElement;
        (el.contains(inner) || offsetWidth === row.offsetWidth ? room : beside).push(offsetWidth)
      }
      return { room, beside }
    },
    /** 有差別的外框都還是記下時的寬 */
    still: () => [...rows.keys()].every((row) => row.offsetWidth === before.get(row.parentElement!)?.kids.get(row)),
    stop: watch.disconnect,
  }
}

/** 裡面的東西自己排起來多寬(不受撐滿、尾端留白影響) */
function naturalWidth(content: Element): number {
  let box = content
  while (box.childElementCount === 1) box = box.children[0]
  let left = Infinity
  let right = -Infinity
  for (const kid of box.children) {
    const width = kid instanceof HTMLElement && kid.offsetWidth
    if (!width) continue
    const { offsetLeft } = kid as HTMLElement
    left = Math.min(left, offsetLeft)
    right = Math.max(right, offsetLeft + width)
  }
  return right > left ? right - left : 0
}

/**
 * @internal — 捲動容器「放不放得下」的判定(BL-1335):跟現在畫了什麼無關,同一個寬只有一種結果。
 * 放不下時內容尾端會多留白(接 ⌄ 用),所以內容的寬 = 自己排起來的寬 + 「放得下」時量到的內距;換密度時內距會變 → 先回到「放得下」的樣子重量。
 * 樣子換好之後(畫面更新前)叫一次 `drawn`。`tail` = 尾端留白有多少不算內容(只問「有沒有哪一項看不到」的用)。
 * 放不下過一次就記著那時的寬:之後內容沒變窄、旁邊沒變、分到的空間沒變大,一定還是放不下,不再量。一路拖窄不必每一步換樣子;
 * 寬都沒變時更不能量:量的瞬間捲動位置會被夾住,正在平順捲動的會停在半路(捲到兩端時遮罩一變就會被叫一次)。
 */
export function overflowJudge(container: Element, onRowResize: Run, tail: () => number = () => 0) {
  const room = overflowRoom(container, onRowResize)
  let swapped = false
  let padding = 0
  let tier: string | null = null
  let need = 0
  /** 放不下時,捲動內容的寬沒變 = 裡面的東西也沒變,不必一個一個再量 */
  let content = ''
  let natural = 0
  const look = (density: string) => {
    const { room: spaces, beside } = room.around()
    const { scrollWidth, clientWidth } = container, now = scrollWidth > clientWidth ? scrollWidth + density : ''
    if (!now || now !== content) natural = naturalWidth(container)
    content = now
    // 容器自己的上限、伸縮方式也算:換掉時現在的寬可能剛好不變,放得下的寬卻變了
    const { maxWidth, flex } = getComputedStyle(container)
    return { need: natural + padding, spaces: [container.clientWidth, ...spaces], beside: [maxWidth, flex, ...beside].join() }
  }
  /** 放不下的時候各有多寬 */
  let tight: ReturnType<typeof look> | null = null
  return {
    *overflows(): Generator<void, boolean> {
      const density = densityOf(container)
      if (!swapped) {
        const wide = container.scrollWidth - tail()
        const overflows = wide > container.clientWidth + 1
        if (overflows) {
          room.remember()
          padding = wide - naturalWidth(container)
          tier = density
          need = wide
        }
        room.saw(overflows)
        return overflows
      }
      const now = look(density), last = tight
      if (tier === density && last && now.need >= last.need && now.beside === last.beside && now.spaces.every((width, i) => width <= last.spaces[i])) return true
      tight = tier === density && !(yield* room.fits(JSON.stringify(now), () => now.need <= container.clientWidth + 1)) ? now : null
      return !!tight
    },
    drawn(overflowing: boolean) {
      swapped = overflowing
      tight = null
      if (!swapped) return
      room.swap()
      // 剛判完放不下:外框與內容都還是那個寬,就是放不下時的寬,不必馬上換回去再量一次
      content = ''
      const now = look(densityOf(container))
      if (now.need === need && room.still()) tight = now
    },
    stop: room.stop,
  }
}
