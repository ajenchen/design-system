/**
 * 畫面稽核(scripts/gates/browser/visual-audit.mjs)的文字對比:讀值(瀏覽器端)與判定(純函式)。
 *
 * 2026-12-25 K169:原本只認 rgb() / rgba() 的字串,字色或底色有一個不是就跳過、還算進量過的字數 —— 本系統的顏色幾乎都是 oklch,
 * AI 面板 31 則 × 淺深色 1,088 個字只判了 2 個。現在任何寫法都先疊成畫面上的顏色再比(canvas 2D 收得下 CSS 收得下的顏色);
 * 還是判不出的記原因,不算量過。
 *
 * 讀值的極限:底色只沿 DOM 祖先找,疊在上面的別的元素看不到(那種由 audit-a11y.mjs 的 axe 判,判不出就算判不出)。
 */
import { isSettledMutedText } from './a11y-gate.mjs'

/**
 * primitives.css 的類別色。規格已定案、不拿 4.5 當改色理由的(color.spec.md「對比門檻」的「判準」與「例外」)認四種:
 *   淺色的淡灰字(isSettledMutedText);停用中的(「停用中的控件不算」,認停用色);類別色淡底(第 1 階)上的第 7 階字;類別色實心底(第 6 階)上的前景,只要不低於同主題白字配綠底。
 * 選哪個前景色對不對由 categorical-color-invariants.mjs 判。剩下一種「主色連結在滑過的底色上」只在滑過時出現,這裡量不到。
 */
export const CATEGORY_HUES = Object.freeze(['blue', 'indigo', 'purple', 'magenta', 'red', 'deep-orange', 'orange', 'amber', 'yellow', 'lime', 'green', 'turquoise'])

/** 瀏覽器端:每一段看得見的字 → 疊好的字色 / 底色,或判不出的原因。settled = 這一對顏色是規格已定案的哪一種(比 token 算出來的顏色,不比數字) */
export function readTextContrastInPage({ categoryHues }) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const paint = (base, layers) => {
    context.fillStyle = base
    context.fillRect(0, 0, 1, 1)
    for (const layer of layers) {
      context.fillStyle = '#010203'
      context.fillStyle = layer
      if (context.fillStyle === '#010203') return null // 收不下的寫法:fillStyle 不會變
      context.fillRect(0, 0, 1, 1)
    }
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
  }
  const same = (left, right) => left && right && left.every((value, at) => value === right[at])
  const opaque = (color) => same(paint('#000', [color]), paint('#fff', [color]))
  const clear = (color) => same(paint('#000', [color]), [0, 0, 0]) && same(paint('#fff', [color]), [255, 255, 255])

  // token 算出來的顏色跟著主題走,同一頁可以有另一個主題的一塊(data-theme):照字所在的那一塊讀,讀過的記著
  const palettes = new Map()
  const paletteAt = (el) => {
    const scope = el.closest('[data-theme]:not(html)') ?? document.body
    if (palettes.has(scope)) return palettes.get(scope)
    const probe = scope.appendChild(document.createElement('span'))
    const token = (name) => { probe.style.color = `var(${name})`; return getComputedStyle(probe).color }
    const palette = {
      subtle: categoryHues.map((hue) => [token(`--color-${hue}-7`), token(`--color-${hue}-1`)]),
      solids: new Set(categoryHues.map((hue) => token(`--color-${hue}-6`))),
      green: token('--color-green-6'), disabled: token('--fg-disabled'),
    }
    probe.remove()
    palettes.set(scope, palette)
    return palette
  }

  const samples = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null)
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent?.trim()
    const parent = walker.currentNode.parentElement
    if (!text || !parent || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) continue
    // WCAG 1.4.3 不管的:裝飾、停用、標誌;看不見的也不算
    let exempt = false, invisible = false, faded = false
    for (let el = parent; el; el = el.parentElement) {
      if (el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('disabled') || el.getAttribute('data-field-mode') === 'disabled'
        || el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-decorative') || (el.getAttribute('role') === 'img' && el.hasAttribute('aria-label'))) { exempt = true; break }
      const opacity = Number(getComputedStyle(el).opacity)
      if (opacity === 0) invisible = true
      else if (opacity < 1) faded = true
    }
    if (exempt) continue
    const rect = parent.getBoundingClientRect()
    const style = getComputedStyle(parent)
    // 只給讀屏的字(sr-only)收成 1×1,畫面上看不到
    if (invisible || rect.width < 1 || rect.height < 1 || (rect.width <= 1 && rect.height <= 1) || style.visibility !== 'visible') continue

    const layers = []
    let nearest = null // 最近一個有底色的祖先(字串);判不出時報告仍寫得出它
    let reason = faded ? '整塊半透明(opacity)' : style.backgroundClip === 'text' ? '字用底圖填色' : null
    for (let el = parent; el; el = el.parentElement) {
      const ground = getComputedStyle(el)
      if (ground.backgroundImage !== 'none') reason ??= '底是漸層或圖'
      if (paint('#000', [ground.backgroundColor]) === null) reason ??= '讀不懂的底色'
      else if (clear(ground.backgroundColor)) continue
      nearest ??= ground.backgroundColor
      layers.unshift(ground.backgroundColor)
      if (reason || opaque(ground.backgroundColor)) break
    }
    const base = {
      text: text.slice(0, 40), fontSize: parseFloat(style.fontSize), fontWeight: parseInt(style.fontWeight, 10) || 400,
      color: style.color, bg: nearest ?? 'rgb(255, 255, 255)',
      selector: parent.tagName.toLowerCase() + (parent.id ? `#${parent.id}` : '') + (parent.className || '').toString().split(' ').filter(Boolean).slice(0, 2).map((name) => `.${name}`).join(''),
    }
    if (!reason && paint('#000', [style.color]) === null) reason = '讀不懂的字色'
    if (reason) { samples.push({ ...base, reason }); continue }
    if (clear(style.color)) continue // 字是透明的:畫面上沒有字
    const { subtle, solids, green, disabled } = paletteAt(parent)
    const settled = style.color === disabled ? '停用色的字' : subtle.some(([ink, ground]) => ink && style.color === ink && base.bg === ground) ? '類別色淡底上的第 7 階字'
      : solids.has(base.bg) ? '類別色實心底上的前景' : null
    samples.push({
      ...base, fg: paint('#fff', [...layers, style.color]), ground: paint('#fff', layers), ...(settled ? { settled } : {}),
      ...(solids.has(base.bg) ? { green: paint('#fff', [green]) } : {}),
    })
  }
  return samples
}

/** WCAG 2.1 相對亮度(https://www.w3.org/TR/WCAG21/#dfn-relative-luminance) */
function relativeLuminance([r, g, b]) {
  const channel = (value) => { const s = value / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}
export function contrastRatio(left, right) {
  const [lighter, darker] = [relativeLuminance(left), relativeLuminance(right)].sort((a, b) => b - a)
  return (lighter + 0.05) / (darker + 0.05)
}
const hex = (rgb) => `#${rgb.map((value) => value.toString(16).padStart(2, '0')).join('')}`
/** 修前就讀得懂的那一種:rgb() / rgba(),透明度不算 */
const plainRgb = (color) => { const parts = /^rgba?\(([^)]+)\)$/.exec(color)?.[1].split(',').map(Number.parseFloat); return parts?.length >= 3 ? parts.slice(0, 3) : null }

/**
 * 判定。回:
 *   sampled 看到幾個字、measured 量了幾個、unmeasured 原因 → 幾個(measured + unmeasured 合計 = sampled);
 *   settled 已定案的例外 → 幾個(不足但不列);
 *   violations = 修前就會紅的那一種(字色、底色都是 rgb 寫法,不足),照舊紅;
 *   insufficient = 其餘不足的,只印不紅:一次量出很多從沒量過的字,清單逐處判完才決定哪些要紅(K169)。
 */
export function judgeTextContrast(samples) {
  const out = { sampled: samples.length, measured: 0, unmeasured: {}, settled: {}, violations: [], insufficient: [] }
  const count = (map, key) => { map[key] = (map[key] || 0) + 1 }
  for (const sample of samples) {
    // WCAG 1.4.3 AA:一般字 4.5、大字 3.0;18 / 粗體 14 沿用本檔原本的寫法
    const large = sample.fontSize >= 18 || (sample.fontSize >= 14 && sample.fontWeight >= 700)
    const threshold = large ? 3 : 4.5
    const record = (fg, bg, ratio) => ({ text: sample.text, fg, bg, ratio: Math.round(ratio * 100) / 100, threshold, fontSize: sample.fontSize, selector: sample.selector })
    const [plainInk, plainGround] = [plainRgb(sample.color), plainRgb(sample.bg)]
    const plainRatio = plainInk && plainGround ? contrastRatio(plainInk, plainGround) : Infinity
    if (sample.reason) count(out.unmeasured, sample.reason)
    else out.measured += 1
    const ratio = sample.reason ? plainRatio : contrastRatio(sample.fg, sample.ground)
    if (ratio >= threshold) continue
    if (plainRatio < threshold) { out.violations.push(record(sample.color, sample.bg, ratio)); continue }
    const [fg, bg] = [hex(sample.fg), hex(sample.ground)]
    const settled = isSettledMutedText({ ruleId: 'color-contrast', fg, bg }) ? '淺色的淡灰字'
      : sample.green && ratio < contrastRatio([255, 255, 255], sample.green) ? null : sample.settled
    if (settled) count(out.settled, settled)
    else out.insufficient.push(record(fg, bg, ratio))
  }
  return out
}

/** 整趟合計要印的幾行:量了幾個、沒量幾個(為什麼)、不足的照「字色 / 底色」合併 */
export function describeTextContrast(scenarios, { limit = 30 } = {}) {
  const sum = (pick) => scenarios.reduce((total, { contrast }) => total + pick(contrast), 0)
  const merge = (pick) => { const out = {}; for (const { contrast } of scenarios) for (const [key, nodes] of Object.entries(pick(contrast))) out[key] = (out[key] || 0) + nodes; return Object.entries(out).sort((a, b) => b[1] - a[1]).map(([key, nodes]) => `${key} ${nodes}`).join('、') }
  const lines = [`文字對比:看到 ${sum((c) => c.sampled)} 個字,量了 ${sum((c) => c.measured)} 個、沒量 ${sum((c) => c.sampled - c.measured)} 個${merge((c) => c.unmeasured) && `(${merge((c) => c.unmeasured)})`}`]
  if (merge((c) => c.settled)) lines.push(`  不足、規格已定案維持的:${merge((c) => c.settled)}(color.spec.md)`)
  const pairs = new Map()
  for (const { name, contrast } of scenarios) for (const item of contrast.insufficient) {
    const key = `${item.fg} / ${item.bg}`
    const pair = pairs.get(key) ?? { key, ratio: item.ratio, threshold: item.threshold, nodes: 0, names: new Set(), item }
    pair.nodes += 1
    pair.names.add(name)
    pairs.set(key, pair)
  }
  const listed = [...pairs.values()].sort((a, b) => a.ratio - b.ratio)
  lines.push(`  其餘不足(只列出、不擋):${listed.reduce((total, pair) => total + pair.nodes, 0)} 個字、${listed.length} 種字色 / 底色`)
  for (const pair of listed.slice(0, limit)) lines.push(`    • ${pair.key}  對比 ${pair.ratio}(要 ${pair.threshold})× ${pair.nodes},例:${[...pair.names][0]}「${pair.item.text}」 ${pair.item.selector}`)
  if (listed.length > limit) lines.push(`    … 另外 ${listed.length - limit} 種,見報告檔 scenarios[].contrast.insufficient`)
  return lines
}
