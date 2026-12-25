/**
 * @internal — 一塊東西底下看起來是什麼顏色:往外找到第一層不透明的底,把中間半透明的疊上去。表格的實底與捲動區的實底共用
 * (2026-12-25 由 use-table-underlay.ts 搬出來)。
 */

const STATE_EVENTS = ['pointerenter', 'pointerleave', 'focusin', 'focusout'] as const
/** 計算後的顏色字串帶不帶透明度(CSSOM 序列化:不透明一律寫成沒有斜線的形式,`rgba(` 只用在半透明) */
export const translucent = (color: string) => /^rgba|\//.test(color)

/** 由下往上疊幾層顏色,回傳疊出來的不透明色;瀏覽器不給畫布時回 null */
export function flatten(layers: string[]): string | null {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) return null
  for (const color of layers) {
    pen.fillStyle = color
    pen.fillRect(0, 0, 1, 1)
  }
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data
  return `rgb(${r} ${g} ${b})`
}

/** 兩端同色的漸層 = 一片單色(`bg-scroller-*`、ScrollArea 的 `background` 這樣疊半透明的底):回傳那個顏色 */
const flatFill = (image: string) => /^linear-gradient\((.+), \1\)$/.exec(image)?.[1]

/** 從 `start` 往外,到第一層不透明的底為止,由下往上列出每一層底色;`image` = 中間有漸層或圖片,沒有單一顏色 */
export function layersBehind(start: Element | null): { colors: string[]; image: boolean } {
  const colors: string[] = []
  let image = false
  for (let el = start; el && !image; el = el.parentElement) {
    const { backgroundColor: color, backgroundImage } = getComputedStyle(el)
    const fill = flatFill(backgroundImage)
    image = backgroundImage !== 'none' && !fill
    if (fill) colors.unshift(fill)
    if (fill && !translucent(fill)) break
    if (color === 'rgba(0, 0, 0, 0)') continue
    colors.unshift(color)
    if (!translucent(color)) break
  }
  return { colors, image }
}

/** `start` 底下看起來的單一顏色;沒有(漸層、圖片、只有半透明)= '' */
export function groundOf(start: Element | null): string {
  const { colors, image } = layersBehind(start)
  if (image || !colors.length || translucent(colors[0])) return ''
  return colors.length === 1 ? colors[0] : flatten(colors) ?? ''
}

/** `root` 自己或外面任何一層的底色可能變了就叫 `sync`(可以叫很多次,由 `sync` 自己比有沒有變)。回傳收拾用的函式。 */
export function watchSurfaces(root: Element, sync: () => void): () => void {
  // 自己與外面每一層的屬性(class、style、data-theme、`data-invalid` 這類狀態屬性)變了就重看;`sync` 自己寫的標記與顏色也會進來一次,看到沒變就停
  const observer = new MutationObserver(sync)
  observer.observe(root, { attributes: true })
  // 產品的外觀也可能跟著斷點(「max-md:border-x-0」)、滑過或聚焦(「hover:border-error」)換,class 不變。等到下一格畫面之前再讀,那時狀態已經定了。
  // 捲動不改根節點的大小,不會進來。
  let look = 0
  const lookAgain = () => { look ||= requestAnimationFrame(() => { look = 0; sync() }) }
  const size = new ResizeObserver(lookAgain)
  size.observe(root)
  window.addEventListener('resize', lookAgain)
  root.addEventListener('transitionend', lookAgain)
  const outer: Element[] = []
  for (let el = root.parentElement; el; el = el.parentElement) {
    outer.push(el)
    observer.observe(el, { attributes: true })
  }
  // 外面那幾層也可能滑過、聚焦才換底色(深色的表看得到),它們的底不經過自己也會變
  for (const el of [root, ...outer]) for (const type of STATE_EVENTS) el.addEventListener(type, lookAgain)
  // 外面有任何一層的底色在漸變,每一格重看一次,全部走完才停(只在走完時看,漸變期間表格會停在舊顏色:亮換暗時整張表一片白)。
  // 停不停看瀏覽器當下還有沒有在走的漸變,不數事件:幾層一起變、同一層中途改去別的顏色,事件的先後都不影響。平常不跑。
  const fading = (el: Element) => el.getAnimations().some((a) => a.playState === 'running' && 'transitionProperty' in a && a.transitionProperty === 'background-color')
  let frame = 0
  const follow = () => {
    sync()
    frame = outer.some(fading) ? requestAnimationFrame(follow) : 0
  }
  const onFade = (e: TransitionEvent) => {
    if (!frame && e.propertyName === 'background-color' && outer.includes(e.target as Element)) follow()
  }
  document.addEventListener('transitionrun', onFade)
  document.addEventListener('transitionend', onFade)
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    cancelAnimationFrame(look)
    size.disconnect()
    window.removeEventListener('resize', lookAgain)
    root.removeEventListener('transitionend', lookAgain)
    for (const el of [root, ...outer]) for (const type of STATE_EVENTS) el.removeEventListener(type, lookAgain)
    document.removeEventListener('transitionrun', onFade)
    document.removeEventListener('transitionend', onFade)
  }
}
