import { readRegionDensity } from '@/design-system/lib/overlay-density'

/** `inner` 往外每一層的鄰居(到 body 底下為止;浮層掛在 body 上,不算)。第幾層 = 在陣列的第幾格 */
function neighborsOf(inner: Element): HTMLElement[][] {
  const levels: HTMLElement[][] = []
  for (let el = inner; el.parentElement && el !== document.body && el.parentElement !== document.body; el = el.parentElement) {
    levels.push([...el.parentElement.children].filter((kid): kid is HTMLElement => kid !== el && kid instanceof HTMLElement))
  }
  return levels
}

/**
 * @internal — 照「放得下」的樣子量(BL-1327、BL-1335)。
 * 放不下才出現的(⌄、…)會擠窄旁邊,放不下就收掉的(尾端的「+」)會讓出寬;拿現在的樣子去判,答案會改變自己的前提:鈕收不掉、同一個寬兩種結果、一直閃。
 * 做法跟工具列收合一樣,不推算、當場量:放不下才出現的先移出版面、收掉的把位置補回去,量完放回,都在同一個工作裡做完,畫面看不到。
 * 誰是出現的、誰是收掉的:樣子一換就跟「放得下」時每一層的鄰居比(`swap`,同一次提交裡叫,之後產品自己增減的不算)。
 * 外框變寬、裡面跟著內容寬不變時沒有人通知,所以有差別的那幾層外框另外看著(`onRowResize`)。
 */
export function overflowRoom(inner: Element, onRowResize: () => void) {
  let before: HTMLElement[][] = []
  let widths = new Map<Element, number>()
  let extra: HTMLElement[] = []
  /** 有差別的外框 → 那一層收掉了多寬 */
  let rows = new Map<HTMLElement, number>()
  const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onRowResize)
  return {
    /** 現在就是「放得下」的樣子:記下每一層有誰、多寬 */
    remember() {
      before = neighborsOf(inner)
      widths = new Map(before.flat().map((el) => [el, el.offsetWidth]))
    },
    /** 剛換成「放不下」的樣子 */
    swap() {
      extra = []
      rows = new Map()
      watch?.disconnect()
      let outer = inner.parentElement
      neighborsOf(inner).forEach((level, i) => {
        const came = level.filter((el) => !widths.has(el))
        const gone = (before[i] ?? []).filter((el) => !el.isConnected)
        extra.push(...came)
        if (outer && came.length + gone.length) {
          rows.set(outer, gone.reduce((sum, el) => sum + widths.get(el)!, 0))
          watch?.observe(outer)
        }
        outer = outer?.parentElement ?? null
      })
    },
    /** 現在是「放不下」的樣子:換回去量一次 */
    measure<T>(read: () => T): T {
      const { scrollLeft } = inner
      const kept = [...extra, ...rows.keys()].map((el) => [el, el.style.cssText] as const)
      for (const [row, lost] of rows) {
        row.style.minHeight = `${row.offsetHeight}px` // 先撐住高度:變矮的那一瞬間,捲到底的頁面會被推動
        if (lost) row.style.paddingInlineEnd = `${parseFloat(getComputedStyle(row).paddingInlineEnd) + lost}px`
      }
      for (const el of extra) el.style.position = 'absolute' // 不用 display:焦點會掉、動畫會重播
      const out = read()
      for (const [el, css] of kept) el.style.cssText = css
      if (inner.scrollLeft !== scrollLeft) inner.scrollLeft = scrollLeft
      return out
    },
    /** 會影響答案的寬(有差別的那幾層,連同裡面每一個) */
    around: () => [...rows.keys()].flatMap((row) => [row, ...row.children]).map((el) => (el as HTMLElement).offsetWidth),
    stop: () => watch?.disconnect(),
  }
}

/** 裡面的東西自己排起來多寬(不受撐滿、尾端留白影響) */
function naturalWidth(content: Element): number {
  let box = content
  while (box.childElementCount === 1) box = box.children[0]
  let left = Infinity
  let right = -Infinity
  for (const kid of box.children) {
    if (!(kid instanceof HTMLElement) || !kid.offsetWidth) continue
    left = Math.min(left, kid.offsetLeft)
    right = Math.max(right, kid.offsetLeft + kid.offsetWidth)
  }
  return right > left ? right - left : 0
}

/**
 * @internal — 捲動容器「放不放得下」的判定(BL-1335):跟現在畫了什麼無關,同一個寬只有一種結果。
 * 放不下時內容尾端會多留白(接 ⌄ 用),所以內容的寬 = 自己排起來的寬 + 「放得下」時量到的內距;換密度時內距會變 → 先回到「放得下」的樣子重量。
 * 樣子換好之後(畫面更新前)叫一次 `drawn`。寬都沒變就不再量:量的瞬間捲動位置會被夾住,正在平順捲動的會停在半路(捲到兩端時遮罩一變就會被叫一次)。
 */
export function overflowJudge(container: Element, onRowResize: () => void) {
  const room = overflowRoom(container, onRowResize)
  let swapped = false
  let padding = 0
  let tier: string | null = null
  /** 上次量的時候的寬與答案 */
  let seen = ''
  let answer = false
  return {
    overflows(): boolean {
      const density = JSON.stringify(readRegionDensity(container))
      if (!swapped) {
        room.remember()
        padding = container.scrollWidth - naturalWidth(container)
        tier = density
        return container.scrollWidth > container.clientWidth + 1
      }
      const need = naturalWidth(container) + padding
      const widths = [density, need, container.clientWidth, ...room.around()].join()
      if (widths !== seen) {
        seen = widths
        answer = tier === density && room.measure(() => need > container.clientWidth + 1)
      }
      return answer
    },
    drawn(overflowing: boolean) {
      swapped = overflowing
      seen = ''
      if (swapped) room.swap()
    },
    stop: room.stop,
  }
}
