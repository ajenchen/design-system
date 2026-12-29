/**
 * @internal drag-auto-scroll — 拖曳靠近邊緣時的自動捲動,給「頂端有黏住的標題列」的捲動盒用(2026-12-25)。
 *
 * **Scope:Internal-only,非 public API**(lib/ 沒有 subpath,不進 root barrel)。用的地方:DataTable(拖列、拖欄)、看板範例分泳道那一種(拖卡片)。
 *
 * 為什麼不用 dnd-kit 的:它從捲動盒頂端量觸發區(@dnd-kit/core 6.3.1 `getScrollDirectionAndSpeed`),而這種捲動盒的頂端是黏住的標題列(表格的表頭、看板的欄標題)。
 * 上面的觸發區大半被它佔掉。表格拖列往上捲只剩 0.1.0-beta.167(捲動盒只有表身)的四成;拖欄時指標就在表頭上,整張表一直往上跑。
 * 它的門檻上下左右、每一層捲動盒共用,調不出來。所以公式、門檻、速度、間隔都照它的,只改兩件:上下從標題列下緣量起;拖表格的欄只捲左右。
 * 左右照舊從捲動盒邊緣量,不扣釘選欄:扣掉的話整塊釘選欄都算「過了邊緣」,在釘選欄之間換順序時中間會一路捲回最左。
 *
 * 外層頁面照舊歸 dnd-kit:它由外層往內層逐層問 `canScroll`,外層要捲就停在那一層。問到這個捲動盒 = 外層都不捲,才輪到這裡;一律回 false,不讓它再捲一次。
 */

const EDGE = 0.2 // dnd-kit defaultThreshold
const SPEED = 10 // dnd-kit 預設 acceleration
const EVERY_MS = 5 // dnd-kit 預設 interval

export interface DragScrollArea {
  /** 頂端有黏住的標題列的那個捲動盒 */
  box: HTMLElement
  /** 黏在盒頂的標題列有多高 */
  headerHeight: number
  /** 上下兩端的觸發區各多高;不給 = 標題列下緣到盒底的 20%。給盒高的 20% = 往下的範圍跟 dnd-kit 一樣大,往上也一樣大 */
  edgeHeight?: number
}
type Point = { x: number; y: number }
type Intent = { back: boolean; forward: boolean }

export interface DragAutoScroll {
  /** 給 DndContext `autoScroll` 的 `canScroll` */
  canScroll: (element: Element) => boolean
  /** 每次判落點時交出指標位置;沒有指標(鍵盤)交 null。`columns` = 拖的是欄,只捲左右 */
  follow: (pointer: Point | null, columns: boolean) => void
  /** 開始新的一趟、放開、取消、卸載 */
  stop: () => void
}

/** 一個方向上每一下捲多少(負 = 往上 / 往左)。這一趟真的往那邊移過才捲(同 dnd-kit 的 scroll intent):從邊緣附近拖起不會自己動 */
function stepOf(at: number, start: number, end: number, intent: Intent, scrolled: number, max: number, zone = (end - start) * EDGE): number {
  if (zone <= 0) return 0
  if (intent.back && scrolled > 0 && at <= start + zone) return (-SPEED * (start + zone - at)) / zone
  if (intent.forward && scrolled < max && at >= end - zone) return (SPEED * (at - end + zone)) / zone
  return 0
}

export function createDragAutoScroll(getArea: () => DragScrollArea | null): DragAutoScroll {
  let pointer: Point | null = null
  let sideways = false
  let intent = { x: { back: false, forward: false }, y: { back: false, forward: false } }
  let timer: ReturnType<typeof setInterval> | undefined
  const halt = () => { clearInterval(timer); timer = undefined }
  const moved = (was: Intent, from: number, to: number): Intent => ({ back: was.back || to < from, forward: was.forward || to > from })
  return {
    follow(next, columns) {
      if (next && pointer) intent = { x: moved(intent.x, pointer.x, next.x), y: moved(intent.y, pointer.y, next.y) }
      pointer = next
      sideways = columns
    },
    canScroll(element) {
      halt()
      const area = getArea()
      if (!area || element !== area.box) return true
      const { box, headerHeight, edgeHeight } = area
      const rect = box.getBoundingClientRect()
      const scroll = () => {
        const x = pointer ? stepOf(pointer.x, rect.left, rect.right, intent.x, box.scrollLeft, box.scrollWidth - box.clientWidth) : 0
        const y = pointer && !sideways ? stepOf(pointer.y, rect.top + headerHeight, rect.bottom, intent.y, box.scrollTop, box.scrollHeight - box.clientHeight, edgeHeight) : 0
        // 指標位置每一下重讀:被拖的列捲出去卸下之後,dnd-kit 找不到捲動盒、不會再問,離開觸發區要自己停
        if (x === 0 && y === 0) return halt()
        box.scrollBy(x, y)
      }
      timer = setInterval(scroll, EVERY_MS)
      return false
    },
    stop() {
      halt()
      pointer = null
      intent = { x: { back: false, forward: false }, y: { back: false, forward: false } }
    },
  }
}
