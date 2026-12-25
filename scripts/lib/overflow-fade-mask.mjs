/**
 * 橫向捲動區兩端的淡出:讀瀏覽器算好的遮罩字串(座標 = 可視範圍)。
 *
 * 產品的淡出掛在捲動盒裡面的可視窗(patterns/horizontal-overflow `OverflowFadeScroller`),它跟著捲動移、恆蓋在可視範圍上;
 * 遮罩掛在捲動盒上的(舊建置、不支援捲動時間軸的瀏覽器)讀捲動盒。兩者的座標相同,不用換算。
 *
 * 頁面函式:用 `page.addInitScript(FADE_MASK_INIT)` 掛成 `window.__fadeMask(scroller)`(回漸層字串或 'none')、
 * `window.__fadeLayer(scroller)`(掛著淡出的那一層)、`window.__fadePad(scroller)`(捲動內容左右的內距)。
 */
const fadeLayerInPage = (scroller) => scroller.querySelector(':scope > [data-overflow-fade-window]') ?? scroller
const fadeMaskInPage = (scroller) => {
  const maskOf = (el) => { const c = getComputedStyle(el); return (c.maskImage && c.maskImage !== 'none' ? c.maskImage : c.webkitMaskImage) || 'none' }
  const own = maskOf(scroller)
  return own !== 'none' ? own : maskOf(window.__fadeLayer(scroller))
}
const fadePaddingInPage = (scroller) => {
  const layer = window.__fadeLayer(scroller), boxes = layer === scroller ? [scroller] : [scroller, layer.firstElementChild]
  const sum = (side) => boxes.reduce((n, el) => n + parseFloat(getComputedStyle(el)[side]), 0)
  return { left: sum('paddingLeft'), right: sum('paddingRight') }
}
export const FADE_MASK_INIT = `window.__fadeLayer = ${fadeLayerInPage}; window.__fadeMask = ${fadeMaskInPage}; window.__fadePad = ${fadePaddingInPage}`
