import { readRegionDensity } from '@/design-system/lib/overlay-density'
import { sharedSizes, type Run } from '@/design-system/lib/in-step'

/** `inner` 往外每一層的外框(到 body 底下為止;浮層掛在 body 上,不算) */
function eachRow(inner: Element, tell: (row: HTMLElement) => void) {
  for (let row = inner.parentElement; row && row !== document.body; row = row.parentElement) {
    tell(row)
  }
}

/**
 * @internal — 照「放得下」的樣子量(BL-1327、BL-1335)。
 * 放不下才出現的(⌄、…)會擠窄旁邊,放不下就收掉的(尾端的「+」)會讓出寬;拿現在的樣子去判,答案會改變自己的前提:鈕收不掉、同一個寬兩種結果、一直閃。
 * 做法跟工具列收合一樣,不推算、當場量:放不下才出現的先移出版面、收掉的把位置補回去,量完放回,都在同一個工作裡做完,畫面看不到。
 * 誰是出現的、誰是收掉的:樣子一換就跟「放得下」時每一層的鄰居比(`swap`,同一次提交裡叫,之後產品自己增減的不算)。
 * 整頁一起走(`lib/in-step.ts`):全部讀完才全部寫,同一排裡並排的兩組也是一起換回去量。
 * 外框變寬、裡面跟著內容寬不變時沒有人通知,所以有差別的那幾層外框也看著(`onRowResize`)。
 */
export function overflowRoom(inner: Element, onRowResize: Run) {
  /** 「放得下」時有誰 → 在哪一層、多寬 */
  let before = new Map<Element, [row: HTMLElement, width: number]>()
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
      eachRow(inner, (row) => { for (const kid of row.children) before.set(kid, [row, (kid as HTMLElement).offsetWidth]) })
    },
    /** 剛換成「放不下」的樣子 */
    swap() {
      extra = []
      rows = new Map()
      watch.disconnect()
      const differs = (row: HTMLElement, lost: number) => { rows.set(row, (rows.get(row) ?? 0) + lost) }
      eachRow(inner, (row) => {
        for (const kid of row.children) if (!before.has(kid) && kid instanceof HTMLElement) { extra.push(kid); differs(row, 0) }
      })
      before.forEach(([row, width], kid) => { if (!kid.isConnected && row.contains(inner)) differs(row, width) })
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
    /** 會影響答案的寬(有差別的那幾層,連同裡面每一個) */
    around: () => [...rows.keys()].flatMap((row) => [row, ...row.children]).map((el) => (el as HTMLElement).offsetWidth),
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
export function overflowJudge(container: Element, onRowResize: Run) {
  const room = overflowRoom(container, onRowResize)
  let swapped = false
  let padding = 0
  let tier: string | null = null
  /** 上次量的時候的寬與答案 */
  let seen = ''
  let answer = false
  let need = 0
  const look = () => [tier, need = naturalWidth(container) + padding, container.clientWidth, ...room.around()].join()
  return {
    *overflows(): Generator<void, boolean> {
      const density = JSON.stringify(readRegionDensity(container))
      if (!swapped) {
        const overflows = container.scrollWidth > container.clientWidth + 1
        if (overflows) {
          room.remember()
          padding = container.scrollWidth - naturalWidth(container)
          tier = density
          need = container.scrollWidth
        }
        room.saw(overflows)
        return overflows
      }
      const now = look()
      if (now !== seen || tier !== density) {
        seen = now
        answer = tier === density && !(yield* room.fits(now, () => need <= container.clientWidth + 1))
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
