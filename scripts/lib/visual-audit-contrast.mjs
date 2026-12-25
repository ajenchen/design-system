// visual-audit 的文字對比:讀值(瀏覽器端)與判定。呼叫端:scripts/gates/browser/visual-audit.mjs;
// 對照組在 scripts/tests/gates/browser/test-visual-audit.mjs(看得清楚的漸層字 → 綠;看不清楚的漸層字、一般字 → 紅,且講得出是哪個字)。

// WCAG 2.1 相對亮度公式
function relativeLuminance([r, g, b]) {
  const channel = (c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}
function contrastRatio(rgb1, rgb2) {
  const L1 = relativeLuminance(rgb1)
  const L2 = relativeLuminance(rgb2)
  const [lighter, darker] = L1 > L2 ? [L1, L2] : [L2, L1]
  return (lighter + 0.05) / (darker + 0.05)
}
function parseRgb(str) {
  const m = /rgba?\(([^)]+)\)/.exec(str)
  if (!m) return null
  const parts = m[1].split(',').map((s) => parseFloat(s.trim()))
  if (parts.length < 3) return null
  return [parts[0], parts[1], parts[2]]
}

// ── Contrast scan:在 page 內跑,抓所有可見文字 node ────────────────────────

export async function scanContrast(page) {
  // Page-side:蒐集所有文字節點的 computedStyle + 父層 bg(往上爬到第一個非透明 bg)
  // WCAG 2.1 豁免(對齊 CLAUDE.md 稽核 canonical 優先順序):
  //   - [aria-hidden="true"] 裝飾性元素
  //   - [data-field-mode="disabled"] / [disabled] — disabled UI 豁免
  //   - [data-decorative] / avatar fallback initials(incidental text)
  //   - logo / brand mark(logotype 豁免)
  const samples = await page.evaluate(() => {
    /** @type {{text:string,color:string,bg:string,fontSize:number,fontWeight:number,selector:string}[]} */
    const out = []
    // 任何 CSS 顏色 → [r, g, b, a](畫一個像素再讀回來,`oklch` 也讀得到);`over` = 先鋪的底
    const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const pixel = (color, over) => {
      ink.clearRect(0, 0, 1, 1)
      for (const layer of [over, color]) if (layer) { ink.fillStyle = layer; ink.fillRect(0, 0, 1, 1) }
      return [...ink.getImageData(0, 0, 1, 1).data]
    }
    // 字看得到的顏色。平常就是 `color`;`color` 全透明、顏色畫在裁成字形的漸層上時(例:「思考中」會閃光的字;漸層可能畫在外面那一層),
    // 取漸層頭尾兩個色標疊到底色上、跟底色差得比較少的那一個 —— 中間那一段只是掃過去,不是停住的樣子
    const paintedColor = (element, bg) => {
      const { color } = getComputedStyle(element)
      if (pixel(color)[3] !== 0) return color
      let painter = element
      while (painter && !(/text/.test(getComputedStyle(painter).backgroundClip) && getComputedStyle(painter).backgroundImage !== 'none')) painter = painter.parentElement
      const stops = painter ? getComputedStyle(painter).backgroundImage.match(/(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\([^()]*\)/g) ?? [] : []
      if (!stops.length) return color
      const base = pixel(bg), apart = (rgb) => rgb.slice(0, 3).reduce((sum, v, i) => sum + Math.abs(v - base[i]), 0)
      const [nearest] = [stops[0], stops.at(-1)].map((stop) => pixel(stop, bg)).sort((p, q) => apart(p) - apart(q))
      return `rgb(${nearest.slice(0, 3).join(', ')})`
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null)
    while (walker.nextNode()) {
      const node = walker.currentNode
      const text = node.textContent?.trim()
      if (!text || text.length === 0) continue
      const parent = node.parentElement
      if (!parent) continue

      // ── WCAG 2.1 豁免判定(walk ancestors 查標記) ──
      let ancestor = parent
      let exempt = false
      while (ancestor) {
        // aria-hidden = 裝飾性(screen reader 略過,對比豁免)
        if (ancestor.getAttribute('aria-hidden') === 'true') { exempt = true; break }
        // disabled UI(WCAG 2.1 明言豁免 1.4.3)
        if (ancestor.hasAttribute('disabled')) { exempt = true; break }
        if (ancestor.getAttribute('data-field-mode') === 'disabled') { exempt = true; break }
        if (ancestor.getAttribute('aria-disabled') === 'true') { exempt = true; break }
        // 裝飾性標記(DS convention)
        if (ancestor.hasAttribute('data-decorative')) { exempt = true; break }
        // logotype 豁免(WCAG 2.1 明言豁免)
        if (ancestor.getAttribute('role') === 'img' && ancestor.hasAttribute('aria-label')) { exempt = true; break }
        ancestor = ancestor.parentElement
      }
      if (exempt) continue

      const style = getComputedStyle(parent)
      // find effective background(走 DOM parent 至第一個非透明)
      let bgEl = parent
      let bg = ''
      while (bgEl) {
        const bgStyle = getComputedStyle(bgEl)
        if (bgStyle.backgroundColor && bgStyle.backgroundColor !== 'rgba(0, 0, 0, 0)' && bgStyle.backgroundColor !== 'transparent') {
          bg = bgStyle.backgroundColor
          break
        }
        bgEl = bgEl.parentElement
      }
      if (!bg) bg = 'rgb(255,255,255)' // default canvas white
      const color = paintedColor(parent, bg)
      // Skip hidden
      const rect = parent.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) continue
      const selPath = (() => {
        let s = parent.tagName.toLowerCase()
        if (parent.id) s += '#' + parent.id
        const cls = (parent.className || '').toString().split(' ').filter(Boolean).slice(0, 2).join('.')
        if (cls) s += '.' + cls
        return s
      })()
      out.push({
        text: text.slice(0, 40),
        color,
        bg,
        fontSize: parseFloat(style.fontSize),
        fontWeight: parseInt(style.fontWeight, 10) || 400,
        selector: selPath,
      })
    }
    return out
  })

  const violations = []
  for (const s of samples) {
    const fg = parseRgb(s.color)
    const bg = parseRgb(s.bg)
    if (!fg || !bg) continue
    const ratio = contrastRatio(fg, bg)
    // WCAG AA:regular text >= 4.5;large text (>= 18px or >= 14px bold) >= 3.0
    const large = s.fontSize >= 18 || (s.fontSize >= 14 && s.fontWeight >= 700)
    const threshold = large ? 3.0 : 4.5
    if (ratio < threshold) {
      violations.push({
        text: s.text,
        fg: s.color,
        bg: s.bg,
        ratio: Math.round(ratio * 100) / 100,
        threshold,
        fontSize: s.fontSize,
        selector: s.selector,
      })
    }
  }
  return { sampled: samples.length, violations }
}
