import * as React from 'react'

const VARS = ['--dt-underlay', '--dt-underlay-tint', '--dt-underlay-tint-color'] as const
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
 * 捲動盒、黏頂表頭、釘選欄、直捲軸都墊實底(data-table.css `--dt-underlay`),實底要跟「表格根節點的半透明底疊在它底下那幾層」同色。
 * CSS 只認得 `bg-canvas` / `bg-surface-raised` 上面最多隔一層 `bg-surface`;放在別的底色裡(灰底 `bg-muted`、卡片包卡片、產品自訂的顏色),
 * dark 的表身會變成頁面的顏色(2026-12-23:灰底容器裡灰階 47 變 30,beta.167 沒有這個問題)。
 * 這裡看表格底下實際有哪幾層:CSS 推得對就不動,推錯才在根節點覆蓋成算好的顏色。覆蓋的也是不透明純色,捲動照樣交給合成器。
 * `--surface` 不透明(light)時底下的顏色看不到,不用算。容器的底是漸層或圖片時沒有單一顏色:照 CSS 的 `--dt-underlay`,由產品宣告在容器上。
 */
export function useTableUnderlay(rootRef: React.RefObject<HTMLElement | null>): void {
  React.useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    let last = ''
    const sync = () => {
      const own = getComputedStyle(root)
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
      const key = `${image}|${own.backgroundColor}|${behind.join('|')}`
      if (key === last) return
      last = key
      for (const name of VARS) root.style.removeProperty(name)
      const box = root.querySelector('[data-datatable-hscroll]')
      if (!box || image || !translucent(own.backgroundColor)) return
      const ground = getComputedStyle(box).backgroundColor
      if (!behind.length || translucent(behind[0])) behind.unshift(ground)
      const tinted = !['', 'none'].includes(own.getPropertyValue('--dt-underlay-tint').trim()) // 外層沒有任何一條宣告過 = 空字串
      if (behind[0] === ground && behind.length === (tinted ? 2 : 1) && (!tinted || behind[1] === own.backgroundColor)) return
      const color = flatten(behind)
      if (!color) return
      root.style.setProperty(VARS[0], color)
      root.style.setProperty(VARS[1], 'none')
      root.style.setProperty(VARS[2], 'transparent')
    }
    sync()
    // 外面每一層的屬性(class、style、data-theme、狀態屬性)變了就重看;底色有漸變的,漸變完再看一次
    const observer = new MutationObserver(sync)
    for (let el = root.parentElement; el; el = el.parentElement) observer.observe(el, { attributes: true })
    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.propertyName === 'background-color' && e.target instanceof Element && e.target !== root && e.target.contains(root)) sync()
    }
    document.addEventListener('transitionend', onTransitionEnd)
    return () => {
      observer.disconnect()
      document.removeEventListener('transitionend', onTransitionEnd)
    }
  }, [rootRef])
}
