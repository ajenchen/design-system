import * as React from 'react'
import { flatten, layersBehind, translucent, watchSurfaces } from '@/design-system/lib/surface-behind'

const VARS = ['--dt-underlay', '--dt-underlay-tint', '--dt-underlay-tint-color', '--dt-surface', '--dt-outer-inset', '--dt-own-image', '--dt-own-image-size', '--dt-own-image-width'] as const
const OWN_FRAME = 'data-own-frame'
const OWN_IMAGE = 'data-own-image'
const SIDES = ['Top', 'Right', 'Bottom', 'Left'] as const

/**
 * 產品有沒有自己改外框:沒有回 null(預設那一圈由最上層畫);有的話回最上層焦點框要往外推多少(四邊框寬的負值)。
 * 預設 = 四邊 1px 實線、框色是記號色、圓角不大於 `rounded-md`;框寬照瀏覽器取整到裝置像素之後的值比。
 */
function ownFrame(own: CSSStyleDeclaration): string | null {
  if (!own.getPropertyValue('--dt-outer-bw')) return null // bordered={false}:本來就由根節點自己畫
  const line = Math.max(1, Math.floor(devicePixelRatio)) / devicePixelRatio
  const width = SIDES.map((side) => parseFloat(own[`border${side}Width`]))
  const plain = SIDES.every((side, i) => Math.abs(width[i] - line) < 0.02 && own[`border${side}Style`] === 'solid'
    && own[`border${side}Color`] === 'rgba(255, 255, 255, 0)')
  const radius = [own.borderTopLeftRadius, own.borderTopRightRadius, own.borderBottomRightRadius, own.borderBottomLeftRadius]
  if (plain && radius.every((r) => parseFloat(r) <= parseFloat(own.getPropertyValue('--radius-md')))) return null
  return width.map((w) => `${-w}px`).join(' ')
}

/** 外框此刻的樣子(只讀)。跟上次一樣 = `ownFrame` 的答案不會變,不用拿掉記號重判 */
const frameLook = (own: CSSStyleDeclaration) => [
  devicePixelRatio, own.getPropertyValue('--dt-outer-bw'), own.getPropertyValue('--radius-md'),
  ...SIDES.flatMap((side) => [own[`border${side}Width`], own[`border${side}Style`], own[`border${side}Color`]]),
  own.borderTopLeftRadius, own.borderTopRightRadius, own.borderBottomRightRadius, own.borderBottomLeftRadius,
].join('|')

/**
 * 捲動盒、黏頂表頭、釘選欄、直捲軸都墊實底(data-table.css `--dt-underlay`),實底要跟「表格根節點的半透明底疊在它底下那幾層」同色。
 * CSS 只認得 `bg-canvas` / `bg-surface-raised` 上面最多隔一層 `bg-surface`;放在別的底色裡(灰底 `bg-muted`、卡片包卡片、產品自訂的顏色),
 * dark 的表身會變成頁面的顏色(2026-12-23:灰底容器裡灰階 47 變 30,beta.167 沒有這個問題)。
 * 這裡看表格底下實際有哪幾層:CSS 推得對就不動,推錯才在根節點覆蓋成算好的顏色。覆蓋的也是不透明純色,捲動照樣交給合成器。
 * 產品用 className / style 換掉表格自己的底色(`bg-muted`、`bg-transparent`…)時,同樣那幾塊改疊產品的顏色(`--dt-surface`)。
 * `--surface` 不透明(light)時底下的顏色看不到,不用算。容器的底是漸層或圖片時沒有單一顏色:照 CSS 的 `--dt-underlay`,由產品宣告在容器上。
 * 產品把**表格自己的底**換成漸層或圖片時不墊實底(標 `data-own-image`,data-table.css):實底會整片蓋住它。代價是開始捲要等主執行緒,跟改了外框的表一樣。
 */
export function useTableUnderlay(rootRef: React.RefObject<HTMLElement | null>): void {
  React.useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    let last = ''
    let seen = ''
    let inset: string | null = null
    const sync = () => {
      const own = getComputedStyle(root)
      // 標記一拿一放,整張表的樣式要重算兩次(它管裁切,也管往下傳的框色):滑過、焦點進出、漸變走完都會進來,外框的樣子真的變了才重判
      const picture = own.backgroundImage === 'none' ? '' : own.backgroundImage
      const looks = `${frameLook(own)}|${!!picture}`
      if (looks !== seen) {
        root.removeAttribute(OWN_FRAME) // 先拿掉再讀:記號的顏色在有這個標記時會換成 --divider
        // 有底圖時外框也由根節點自己畫:最上層那一圈底下要墊單一顏色
        inset = ownFrame(own) ?? (picture && own.getPropertyValue('--dt-outer-bw') ? SIDES.map((side) => `${-parseFloat(own[`border${side}Width`])}px`).join(' ') : null)
        root.toggleAttribute(OWN_FRAME, inset !== null)
        root.toggleAttribute(OWN_IMAGE, !!picture)
        seen = `${frameLook(own)}|${!!picture}` // 放回標記之後的樣子,下次才比得到
      }
      const { colors: behind, image } = translucent(own.backgroundColor) ? layersBehind(root.parentElement) : { colors: [], image: false }
      // 表頭畫同一張漸層的最上面那一段:大小照整張表,跟底下接得起來。圖片、或產品自己定了大小的對不準,表頭照舊用單一顏色
      const slice = picture && !picture.includes('url(') && own.backgroundSize === 'auto' ? `${root.clientWidth}px ${root.clientHeight}px` : ''
      const key = `${image}|${own.backgroundColor}|${behind.join('|')}|${inset}|${picture}|${slice}`
      if (key === last) return
      last = key
      for (const name of VARS) root.style.removeProperty(name)
      const box = root.querySelector('[data-datatable-hscroll]')
      const body = root.querySelector('.dtScrollBackdrop')
      if (inset) root.style.setProperty(VARS[4], inset)
      if (slice) {
        root.style.setProperty(VARS[5], picture)
        root.style.setProperty(VARS[6], slice)
        root.style.setProperty(VARS[7], slice.split(' ')[0])
      }
      if (!box || !body) return
      const surface = getComputedStyle(body).backgroundColor // 上面剛拿掉覆蓋,這時讀到的是 `--surface`
      if (own.backgroundColor !== surface) root.style.setProperty(VARS[3], own.backgroundColor)
      if (image || !translucent(own.backgroundColor)) return
      const ground = getComputedStyle(box).backgroundColor
      if (!behind.length || translucent(behind[0])) behind.unshift(ground)
      const tinted = !['', 'none'].includes(own.getPropertyValue('--dt-underlay-tint').trim()) // 外層沒有任何一條宣告過 = 空字串
      if (behind[0] === ground && behind.length === (tinted ? 2 : 1) && (!tinted || behind[1] === surface)) return
      const color = flatten(behind)
      if (!color) return
      root.style.setProperty(VARS[0], color)
      root.style.setProperty(VARS[1], 'none')
      root.style.setProperty(VARS[2], 'transparent')
    }
    sync()
    return watchSurfaces(root, sync)
  }, [rootRef])
}
