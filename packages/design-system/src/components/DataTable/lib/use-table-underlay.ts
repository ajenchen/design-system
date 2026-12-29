import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'

/** 中間那一層(tint)的兩種寫法;直接上色的那幾塊要關掉 */
const TINT = [['--dt-underlay-tint', 'none'], ['--dt-underlay-tint-color', 'transparent']] as const
const INSET = '--dt-outer-inset'
const OWN_FRAME = 'data-own-frame'
const STATE_EVENTS = ['pointerenter', 'pointerleave', 'focusin', 'focusout'] as const
/** 真正墊實底的那幾塊(data-table.css 用到 `--dt-underlay` 的規則),加上只疊中間那一層的內容盒 */
const GROUNDS = '[data-datatable-hscroll],[data-datatable-vscroll-proxy],[data-datatable-vscroll-start],.dtHeaderBand,.dtStickyLane,.dtMountedGround,.dtScrollBackdrop'
const SIDES = ['Top', 'Right', 'Bottom', 'Left'] as const
/** 計算後的顏色字串帶不帶透明度(CSSOM 序列化:不透明一律寫成沒有斜線的形式,`rgba(` 只用在半透明) */
const translucent = (color: string) => /^rgba|\//.test(color)

/** 由下往上疊幾層顏色,回傳疊出來的不透明色;瀏覽器不給畫布時回 null */
function flatten(layers: string[]): string | null {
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

/**
 * 產品有沒有自己改外框:沒有回 null(預設那一圈由最上層畫);有的話回最上層焦點框要往外推多少(四邊框寬的負值)。
 * 預設 = 沒有正在漸變(`fading`)、四邊 1px 實線、框色是記號色(`hold`)、圓角不大於 `rounded-md`;框寬照瀏覽器取整到裝置像素之後的值比。
 */
function ownFrame(own: CSSStyleDeclaration, hold: string, fading: boolean): string | null {
  if (!own.getPropertyValue('--dt-outer-bw')) return null // bordered={false}:本來就由根節點自己畫
  const line = Math.max(1, Math.floor(devicePixelRatio)) / devicePixelRatio
  const width = SIDES.map((side) => parseFloat(own[`border${side}Width`]))
  const plain = SIDES.every((side, i) => Math.abs(width[i] - line) < 0.02 && own[`border${side}Style`] === 'solid'
    && own[`border${side}Color`] === hold)
  const radius = [own.borderTopLeftRadius, own.borderTopRightRadius, own.borderBottomRightRadius, own.borderBottomLeftRadius]
  if (!fading && plain && radius.every((r) => parseFloat(r) <= parseFloat(own.getPropertyValue('--radius-md')))) return null
  return width.map((w) => `${-w}px`).join(' ')
}

/**
 * 捲動盒、黏頂表頭、釘選欄、直捲軸都墊實底(data-table.css `--dt-underlay`),實底要跟「表格根節點的半透明底疊在它底下那幾層」同色。
 * CSS 只認得 `bg-canvas` / `bg-surface-raised` 上面最多隔一層 `bg-surface`;放在別的底色裡(灰底 `bg-muted`、卡片包卡片、產品自訂的顏色),
 * dark 的表身會變成頁面的顏色(2026-12-23:灰底容器裡灰階 47 變 30,beta.167 沒有這個問題)。
 * 這裡看表格底下實際有哪幾層:CSS 推得對就不動,推錯才把算好的顏色直接寫在墊實底的那幾塊上。寫的也是不透明純色,捲動照樣交給合成器。
 * 不寫在根節點的變數上:變數往下繼承,每寫一次整張表的樣式都要重算,換主題就算兩趟(BL-1286)、外面漸變時一格 50 到 100 毫秒(BL-1284)。
 * 產品用 className / style 換掉表格自己的底色(`bg-muted`、`bg-transparent`…)時,同樣那幾塊改疊產品的顏色(`--dt-surface`),一樣只寫在那幾塊上(BL-1340)。
 * `--surface` 不透明(light)時底下的顏色看不到,不用算。容器的底是漸層或圖片時沒有單一顏色:照 CSS 的 `--dt-underlay`,由產品宣告在容器上。
 * `frame` 變了 = 整張表重新掛上(開、關列拖曳與分頁):換成盯著新的根節點。
 */
export function useTableUnderlay(rootRef: React.RefObject<HTMLElement | null>, frame: string): void {
  const paintRef = React.useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    const root = rootRef.current
    // 沒有動畫功能的環境(產品單元測試的 jsdom)整段不做:裡面讀得到漸變才算得出顏色,直接呼叫會一掛上就報錯、整棵畫面被卸載(BL-1450)
    if (!root?.animate || !root.getAnimations || typeof ResizeObserver === 'undefined') return
    let last = ''
    let inset: string | null = null
    let color: string | null = null
    /** 產品換掉的底色;沒換 = null */
    let skin: string | null = null
    let tinted = false
    /** 這個顏色已經寫過的塊(弱引用:拿掉的釘選欄不會被留在記憶體裡) */
    let painted = new WeakSet<HTMLElement>()
    let ring: Animation[] = []
    // 每次都從頁面上找現在掛著的塊,寫過的不重寫。每次畫完也叫一次:捲動換列、改釘選才掛上來的那幾塊,當格就要有對的顏色
    const paint = () => {
      for (const el of root.querySelectorAll<HTMLElement>(GROUNDS)) {
        const { style, dataset } = el
        const bar = 'datatableVscrollProxy' in dataset // 量到捲軸不佔位時才標 `data-overlay`、不墊底,所以每次都看
        if ((painted.has(el) && !bar) || el.closest('[data-data-table-outer]') !== root) continue
        painted.add(el)
        const own = 'overlay' in dataset ? null : color
        const top = 'overlay' in dataset ? null : skin
        const off = own && tinted // 真的有中間那一層才關:變數會往釘選欄的格子繼承
        if (el.matches('.dtScrollBackdrop')) {
          style.boxShadow = off ? 'none' : ''
          style.backgroundColor = top ?? '' // 整張表都在它裡面,所以直接寫顏色,不寫變數
          continue
        }
        style.backgroundColor = own ?? ''
        // 捲動盒裡是整張表,變數不能寫在它身上;它自己也不疊 tint
        if ('datatableHscroll' in dataset) continue
        for (const [name, value] of TINT) style.setProperty(name, off ? value : '')
        style.setProperty('--dt-surface', top)
      }
    }
    /** 換顏色;null = 還給樣式表。`tint` = 外層有中間那一層要關掉;`face` = 產品換掉的底色 */
    const fill = (next: string | null, face: string | null, tint = false) => {
      if (!next && !color && !face && !skin) return
      color = next
      skin = face
      tinted = tint
      painted = new WeakSet()
      paint()
      // 最上層那一圈四條細邊都是偽元素,用動畫寫(同 data-table.css `.dtFrameEdge::before`,只把實底換成算好的顏色、少中間那一層,或把 surface 換成產品的底色);產品自己畫外框時沒有這一圈
      for (const a of ring) a.cancel()
      ring = []
      if ((!next && !face) || inset) return
      const edge = ['var(--divider)', face ?? 'var(--surface)', ...(next ? [next] : [`var(${TINT[1][0]}, transparent)`, 'var(--dt-underlay, var(--canvas))'])].map((c) => `inset 0 0 0 var(--dt-outer-bw, 0px) ${c}`).join()
      // 起點、終點都給:只給一格 = 終點,停在起點時顯示的還是樣式表的舊顏色
      ring = [...root.querySelectorAll(':scope > .dtFrameEdge')].map((el) => el.animate({ boxShadow: [edge, edge] }, { duration: 1, fill: 'both', pseudoElement: '::before' }))
      for (const a of ring) a.pause()
    }
    paintRef.current = () => { if (color || skin) paint() }
    const sync = () => {
      const own = getComputedStyle(root)
      const mark = getComputedStyle(root, '::after') // 記號色與 `--surface` 此刻的值:最上層那一圈照抄一份,不會漸變
      // 外框正在漸變就先由根節點畫,走完(`transitionend`)再看:途中的顏色一路看得到,也不必猜它要去哪裡
      inset = ownFrame(own, mark.borderTopColor, root.getAnimations().some((a) => /^border/.test((a as CSSTransition).transitionProperty)))
      root.toggleAttribute(OWN_FRAME, !!inset)
      const behind: string[] = []
      let image = false
      if (translucent(own.backgroundColor)) {
        for (let el = root.parentElement; el && !image; el = el.parentElement) {
          const { backgroundColor: color, backgroundImage } = getComputedStyle(el)
          image = backgroundImage !== 'none'
          if (color === 'rgba(0, 0, 0, 0)') continue
          behind.unshift(color)
          if (!translucent(color)) break
        }
      }
      const surface = mark.columnRuleColor
      // 樣式表推的底與中間那一層也要比:深色的灰底與卡片顏色字串一樣,只比顏色會以為沒變
      const key = `${image}|${surface}|${own.backgroundColor}|${inset}|${own.getPropertyValue('--dt-underlay')}|${own.getPropertyValue(TINT[0][0])}|${behind.join('|')}`
      if (key === last) return
      last = key
      const box = root.querySelector<HTMLElement>('[data-datatable-hscroll]')
      root.style.setProperty(INSET, inset) // null = 拿掉
      if (!box) return
      const face = own.backgroundColor === surface ? null : own.backgroundColor
      if (image || !translucent(own.backgroundColor)) return fill(null, face)
      box.style.backgroundColor = ''
      const ground = getComputedStyle(box).backgroundColor // 樣式表推的那一層
      if (!behind.length || translucent(behind[0])) behind.unshift(ground)
      const tint = !['', 'none'].includes(own.getPropertyValue(TINT[0][0]).trim()) // 外層沒有任何一條宣告過 = 空字串
      fill(behind[0] === ground && behind.length === (tint ? 2 : 1) && (!tint || behind[1] === surface) ? null : flatten(behind), face, tint)
    }
    sync()
    // 自己與外面每一層的屬性(class、style、data-theme、`data-invalid` 這類狀態屬性)變了就重看;自己寫的標記與顏色也會進來一次,看到沒變就停
    const stop = new AbortController()
    const { signal } = stop
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true })
    // 產品的外觀也可能跟著斷點(「max-md:border-x-0」)、滑過或聚焦(「hover:border-error」)換,class 不變。等到下一格畫面之前再讀,那時狀態已經定了。
    // 捲動不改根節點的大小,不會進來。
    let look = 0
    const lookAgain = () => { look ||= requestAnimationFrame(() => { look = 0; sync(); size.observe(watched()) }) }
    // 表格藏著時換了寬、再打開:量列高、捲軸的那幾支在同一輪通知裡把表格改高,瀏覽器這一輪不能再通知一次,會往頁面丟「ResizeObserver loop」錯誤(BL-1399)。
    // 本來就等下一格才讀 → 收到就先不看,下一格讀完再接著看(接上時一定會通知一次,大小沒變就到此為止)
    // 看裡面那一層(跟根節點一起變大變小):填滿高度的表格在工具列變高的通知裡改高,根節點跟工具列一樣深,那一輪送不到,會丟同一種錯(BL-1237)
    const watched = () => root.firstElementChild ?? root
    let seen = ''
    const size = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (seen === (seen = `${width}/${height}`)) return
      size.disconnect()
      lookAgain()
    })
    size.observe(watched())
    window.addEventListener('resize', lookAgain, { signal })
    root.addEventListener('transitionend', lookAgain, { signal })
    const outer: Element[] = []
    for (let el = root.parentElement; el; el = el.parentElement) {
      outer.push(el)
      observer.observe(el, { attributes: true })
    }
    // 外面那幾層也可能滑過、聚焦才換底色(深色的表看得到),它們的底不經過表格也會變
    for (const el of [root, ...outer]) for (const type of STATE_EVENTS) el.addEventListener(type, lookAgain, { signal })
    // 外面有任何一層的底色在漸變,每一格重看一次,全部走完才停(只在走完時看,漸變期間表格會停在舊顏色:亮換暗時整張表一片白)。
    // 停不停看瀏覽器當下還有沒有在走的漸變,不數事件:幾層一起變、同一層中途改去別的顏色,事件的先後都不影響。平常不跑。
    const fading = (el: Element) => el.getAnimations().some((a) => a.playState === 'running' && (a as CSSTransition).transitionProperty === 'background-color')
    let frame = 0
    const follow = () => {
      const live = outer.some(fading)
      sync()
      frame = live ? requestAnimationFrame(follow) : 0
    }
    const onFade = (e: TransitionEvent) => {
      if (!frame && e.propertyName === 'background-color' && outer.includes(e.target as Element)) follow()
    }
    document.addEventListener('transitionrun', onFade, { signal })
    document.addEventListener('transitionend', onFade, { signal })
    return () => {
      stop.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      cancelAnimationFrame(look)
      size.disconnect()
      paintRef.current = null
      fill(null, null)
    }
  }, [rootRef, frame])
  // 每次畫完、繪製前;平常沒有要寫的顏色就什麼都不做
  useLayoutEffect(() => paintRef.current?.())
}
