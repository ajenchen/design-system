// ═══════════════════════════════════════════════════════════════════════════
// 說明頁標題的頁面量具 —— 「有哪些文件標題、幾級、多大、離上一塊與下一塊多遠」的**唯一**實作
// ═══════════════════════════════════════════════════════════════════════════
//
// 使用者:scripts/gates/browser/doc-heading-inventory-invariant.mjs(全站盤點)。容許差常數另由 section-gap-invariant.mjs 讀。
// 規範:packages/design-system/src/tokens/typography/typography.spec.md「文件樣式」;樣子的正本 stories-helpers/document.css。
// 2026-12-22 前本檔量的是「標題底下有幾塊」(產品標記 data-heading-content、請 Storybook 重判);那套判法已移除(同規格「來源」)。
//
// 文件標題 = 帶 `document-h1`–`document-h4` 樣式名的元素(共用小工具 stories-helpers/examples/section-heading.tsx 的 DocumentHeading 套的)。
// 量法:
//   · 上方距離 = 標題頂 − 畫面上排在它前面的那一塊的底。標題是容器的第一個子節點時往外一層找(容器只是分組,距離寫在容器上);
//     走到有框、有底色、有內距、會裁切、或並排的容器為止都沒有前一塊 = 那個框的第一塊 → above: null(框的內距不是文件樣式)。
//   · 下方距離 = 後面那一塊的頂 − 標題底;標題是容器的最後一個子節點時同樣往外找。後面那一塊以標題開頭 → nextLevel = 那個標題的級數。
//   · 佔位置的子節點:跳過 style / script / template、display:none、絕對 / 固定定位、0 高度;display:contents 換成它的子節點。
//   · 前一塊跟標題並排(底不在標題上面)→ above: null。

import { SUBPIXEL_TOLERANCE_PX } from './browser-gate-limits.mjs'

/** 量到的距離與規則值的容許差(subpixel)。scripts/gates/browser/section-gap-invariant.mjs 的 TOL 也讀這一份(同一個理由,不另寫)。 */
export const DOC_HEADING_GAP_TOL_PX = SUBPIXEL_TOLERANCE_PX

/** 量測前要連續靜止的影格數(openStory / waitForDocsRender 的 settleFrames)。 */
export const DOC_HEADING_SETTLE_FRAMES = 5

/** 說明頁標題的級數(document-h1–h4)。 */
export const DOC_HEADING_LEVELS = [1, 2, 3, 4]

/**
 * 純函式:typography.spec.md「文件樣式」對照表的標題四列 → 每一級要的字級、粗細、上方距離(內文字級的倍數)。
 * 讀這張表的只有這一份(靜態檢查 tutorial-page-invariant.mjs R14 拿它比 document.css;瀏覽器檢查 doc-heading-inventory-invariant.mjs 拿它比畫面)。
 * 讀不到那一列 → size / weight / factor 是 null(呼叫端判「沒量到」)。
 * @returns {Array<{ level: number, line: number, size: string|null, weight: string|null, factor: string|null }>}
 */
export function documentHeadingSpec(specText) {
  const lines = (specText ?? '').split('\n')
  return DOC_HEADING_LEVELS.map((level) => {
    const at = lines.findIndex((l) => l.startsWith(`| 標題 ${level}`))
    const row = at < 0 ? null : lines[at].match(/`(text-[\w-]+)` \/ `(font-\w+)` \| 內文字級 × ([\d.]+) \|/)
    return { level, line: at + 1 || 1, size: row?.[1] ?? null, weight: row?.[2] ?? null, factor: row?.[3] ?? null }
  })
}

/**
 * 頁面函式:依文件順序列出每個看得到的文件標題。**以 page.evaluate / openStory 的 probe 序列化傳入,不得引用外層變數。**
 * @returns {{ headings: Array<{ level: number, tag: string, title: string, fontSize: number, fontWeight: number, width: number,
 *   above: number|null, below: number|null, nextLevel: number|null, inDocs: boolean, storyName: { at: number, level: number, fontSize: number, title: string }|null }>,
 *   sizes: Record<string, number>, block: number, measure: number, density: string }}  sizes / block / measure = 頁面上的 token 值(px)
 */
export const listDocumentHeadingsInPage = () => {
  const LEVEL = /(?:^|\s)document-h([1-4])(?:\s|$)/
  const levelOf = (el) => Number((el.getAttribute('class') ?? '').match(LEVEL)?.[1] ?? 0)
  const round = (n) => Math.round(n * 10) / 10
  const rectOf = (el) => el.getBoundingClientRect()
  const inFlowChildren = (el) => {
    const out = []
    for (const child of el.children) {
      if (['STYLE', 'SCRIPT', 'TEMPLATE'].includes(child.tagName)) continue
      const cs = getComputedStyle(child)
      if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue
      if (cs.display === 'contents') { out.push(...inFlowChildren(child)); continue }
      if (rectOf(child).height > 0) out.push(child)
    }
    return out
  }
  const flowParent = (el) => {
    let p = el.parentElement
    while (p && getComputedStyle(p).display === 'contents') p = p.parentElement
    return p
  }
  /** 有自己的外框 / 底色 / 內距 / 裁切,或把子節點並排 —— 裡面第一塊離框多遠是框的事。 */
  const isFrame = (el) => {
    const cs = getComputedStyle(el)
    const side = el.tagName === 'BODY' || el.id === 'storybook-root' || el.id === 'storybook-docs' || el.classList.contains('sb-story')
    return side || ['Top', 'Bottom'].some((s) => parseFloat(cs[`padding${s}`]) > 0 || parseFloat(cs[`border${s}Width`]) > 0)
      || !['rgba(0, 0, 0, 0)', 'transparent'].includes(cs.backgroundColor) || cs.overflowY !== 'visible'
  }
  const isSideBySide = (el) => {
    const cs = getComputedStyle(el)
    return /^(?:inline-)?grid$/.test(cs.display) || (/flex$/.test(cs.display) && !cs.flexDirection.startsWith('column')) || cs.display === 'table-cell'
  }
  const leading = (el) => { let n = el; while (n) { const lv = levelOf(n); if (lv) return lv; n = inFlowChildren(n)[0] } return null }
  const distance = (heading, dir) => {
    let node = heading
    for (;;) {
      const parent = flowParent(node)
      // 收合區塊(<details>)的內容自成一框:裡面第一塊離摘要多遠是收合區塊的事
      if (!parent || parent.tagName === 'DETAILS') return null
      const siblings = inFlowChildren(parent)
      const other = siblings[siblings.indexOf(node) + dir]
      if (other && !isSideBySide(parent)) {
        const px = dir < 0 ? rectOf(heading).top - rectOf(other).bottom : rectOf(other).top - rectOf(heading).bottom
        return { px: round(px), other }
      }
      if (isSideBySide(parent) || isFrame(parent)) return null
      node = parent
    }
  }
  const rootStyle = getComputedStyle(document.documentElement)
  const sizes = {}
  for (const name of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'body-lg', 'body', 'caption']) sizes[`text-${name}`] = parseFloat(rootStyle.getPropertyValue(`--font-${name}-size`))
  const storyNames = [...document.querySelectorAll('#storybook-docs .sb-anchor > :is(h1, h2, h3, h4), #storybook-docs [data-ds-docs] > :is(h1, h2, h3, h4)')]
  const headings = []
  for (const el of document.querySelectorAll('[class*="document-h"]')) {
    const level = levelOf(el)
    if (!level) continue
    const rect = rectOf(el)
    const cs = getComputedStyle(el)
    if (!(rect.width > 1 && rect.height > 1) || cs.visibility !== 'visible') continue
    const above = distance(el, -1)
    const below = distance(el, 1)
    // 自動文件頁:這一則範例的名稱 = 範例框外面、離它最近的那個 h2 / h3
    const canvas = el.closest('#storybook-docs .sb-story')
    const nameEl = canvas ? storyNames.filter((h) => h.compareDocumentPosition(canvas) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1) : null
    headings.push({
      level, tag: el.tagName.toLowerCase(), title: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 60),
      fontSize: parseFloat(cs.fontSize), fontWeight: Number(cs.fontWeight), width: round(rect.width),
      above: above?.px ?? null, below: below?.px ?? null, nextLevel: below ? leading(below.other) : null,
      storyName: nameEl ? { at: storyNames.indexOf(nameEl), level: Number(nameEl.tagName[1]), fontSize: parseFloat(getComputedStyle(nameEl).fontSize), title: nameEl.textContent.trim().slice(0, 40) } : null,
      inDocs: Boolean(canvas),
    })
  }
  // 塊距 = document.css `document-gap`(--spacing × 3);--spacing 用長度單位寫,拿一個探針量成 px
  const ruler = document.body.appendChild(document.createElement('div'))
  ruler.style.cssText = 'position:absolute;visibility:hidden;height:calc(var(--spacing) * 3)'
  const block = round(rectOf(ruler).height)
  ruler.remove()
  return { headings, sizes, block, measure: parseFloat(rootStyle.getPropertyValue('--document-measure')), density: document.documentElement.getAttribute('data-density') ?? '' }
}
