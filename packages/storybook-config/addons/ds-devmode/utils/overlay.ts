/**
 * Redline overlay rendered inside the canvas iframe document.
 * Built imperatively (no React) — cheap + no iframe bundling concerns.
 *
 * Visual idiom mix(2026-04-25):
 * - Element badge + 18×12 size gate → **Inspired by** Chrome `tool_highlight.ts`(2026-05-13 codex Q3 fix:
 *   原「同源」claim 降「inspired by」— `drawElementTitle` arrow-width + arrowInset idiom 對齊,但無 source-level port)。
 * - Distance line + T-cap + extension lines + red label → **Sketch / Figma / CAD redline 派**
 *   (Chrome 沒 inter-element distance 測量功能,inspector_overlay 無此 component)。
 * - Padding/margin per-side 數字 → **不畫於 canvas**(Chrome 只畫色塊,per-side 數字僅
 *   在 panel — 我們同 idiom)。
 *
 * Panel canonical:任何 value 都能在 Panel 看到 — 4-rect anatomy(margin/border/padding/
 * content + position 5 層,**Inspired by** Chrome `MetricsSidebarPane.ts` 5-layer model concept
 * — 2026-05-13 codex Q3 fix:真 Chromium source `metricsSidebarPane.css` 是 flex 非 grid,layout
 * primitive 不同,降「同源」claim 為「inspired by」)/ 4 邊 padding / margin / distancesToParent / Author CSS。
 *
 * 落地規則:
 * - Property badge:rect.width < BADGE_MIN_W OR rect.height < BADGE_MIN_H → suppress。
 * - Distance label:line length < LABEL_MIN_LINE → 不畫數字,只畫 line + T-cap。
 * - 數字或標籤跟選取框、另一元素或其他標籤重疊時，以量測對象為優先。
 */
import { measureBox, measureParent } from './dom-geometry'

const OVERLAY_ID = '__ds_devmode_overlay__'

// Threshold constants(對齊 Chrome inspector_overlay/tool_highlight.ts)
const BADGE_MIN_W = 18  // Chrome 同值:arrowWidth + 2 * arrowInset
const BADGE_MIN_H = 12  // 我們 redline 派 minimum;< 12 連 outline 視覺都太小,badge 多餘
const LABEL_MIN_LINE = 8  // 實際能否放下還要看數字寬高
const MAX_LINE = 200  // 超過此長度的 redline 無視覺價值且必跨過其他元件遮擋(常見:page-wide
                     // parent container 邊到元件 1000+ px),改 panel canonical(值在那裡)
                     // Trade-off vs 完整視覺:>200px 線視覺資訊量低,Panel 顯數字更實用

interface DrawOptions {
  element: Element
  mode: 'live' | 'pin'
  label?: string
  /** Figma-style sibling distance:pin mode hover 到其他元素時畫 edge-to-edge gap */
  sibling?: Element | null
}

// Labels-hidden state — toggled via `H` key(對齊 Chrome `Ctrl+hold` idiom 暫時清空 redline
// 數字看視覺對齊)。Module-level state 跨 element re-pin 持續。
let labelsHidden = false
export function toggleLabels(): boolean {
  labelsHidden = !labelsHidden
  const root = document.getElementById(OVERLAY_ID)
  if (root) root.setAttribute('data-labels-hidden', String(labelsHidden))
  return labelsHidden
}
export function getLabelsHidden(): boolean { return labelsHidden }

const ensureRoot = (): HTMLElement => {
  let root = document.getElementById(OVERLAY_ID) as HTMLElement | null
  if (root) return root
  root = document.createElement('div')
  root.id = OVERLAY_ID
  root.setAttribute('aria-hidden', 'true')
  root.style.cssText = `
    position: fixed; inset: 0; overflow: clip; pointer-events: none; z-index: 2147483647;
    font: 11px -apple-system, 'SF Pro Text', system-ui, sans-serif;
  `
  if (labelsHidden) root.setAttribute('data-labels-hidden', 'true')
  document.body.appendChild(root)
  // CSS rule:`H` 鍵切到 hidden 時 fade 全 redline 數字 label(class `__ds-label`),保留
  //   line + outline + hatch。inject 一次即可,後續 ensureRoot 不重複插。
  const STYLE_ID = '__ds_devmode_overlay_style__'
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = `#${OVERLAY_ID}[data-labels-hidden="true"] .__ds-label { visibility: hidden !important; }`
    document.head.appendChild(style)
  }
  return root
}

const makeDiv = (cssText: string, text?: string) => {
  const d = document.createElement('div')
  d.style.cssText = cssText
  if (text != null) d.textContent = text
  return d
}

const SELECTION = '#7c3aed'
const HALO_OUTLINE = '0 0 0 2px rgba(255,255,255,.9)'
const GUIDE = '#e23345'

function distanceLabel(value: number, x: number, y: number) {
  const label = makeDiv(
    `position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%);
     background:#fff;color:#b91c30;padding:0 4px;border-radius:4px;
     font-weight:650;font-size:11px;line-height:16px;font-variant-numeric:tabular-nums;
     box-shadow:0 0 0 1px rgba(225,48,65,.4),0 1px 3px rgba(15,23,42,.12);
     white-space:nowrap;z-index:1;`,
    String(Number(value.toFixed(2))),
  )
  label.className = '__ds-label'
  return label
}

const redLine = (cssText: string) => makeDiv(
  `position:absolute;background:${GUIDE};box-shadow:0 0 0 1px rgba(255,255,255,.75);${cssText}`,
)

const T_CAP = 6

const teeCapVertical = (centerX: number, centerY: number) =>
  redLine(`left:${centerX - 0.5}px;top:${centerY - T_CAP / 2}px;width:1px;height:${T_CAP}px;`)

const teeCapHorizontal = (centerX: number, centerY: number) =>
  redLine(`left:${centerX - T_CAP / 2}px;top:${centerY - 0.5}px;width:${T_CAP}px;height:1px;`)

/**
 * Dimension extension line(從元素邊延伸的短 perpendicular line)。
 * CAD / drafting / Chrome DevTools 慣例,讓「測量從哪元素邊出發」一目了然。
 * 比 distance line 更細(1px,半透明)避免 noise,但仍 visible halo。
 */
const extensionLine = (cssText: string) =>
  makeDiv(
    `position:absolute;background:rgba(236,68,54,0.5);
     box-shadow:0 0 0 1px rgba(255,255,255,0.7);
     ${cssText}`,
  )

const paddingHatch = (left: number, top: number, width: number, height: number) => {
  if (width <= 0 || height <= 0) return null
  return makeDiv(
    `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;
     background:repeating-linear-gradient(-45deg,rgba(219,234,254,.48) 0 3px,rgba(37,99,235,.35) 3px 6px);
     pointer-events:none;`,
  )
}

export function clearOverlay() {
  const root = document.getElementById(OVERLAY_ID)
  if (root) root.remove()
}


function drawGuide(root: HTMLElement, horizontal: boolean, from: number, to: number, axis: number) {
  const length = to - from
  if (length < 1 || length > MAX_LINE) return false
  if (horizontal) {
    root.append(
      redLine(`left:${from}px;top:${axis - 0.5}px;width:${length}px;height:1px;`),
      teeCapVertical(from, axis), teeCapVertical(to, axis),
    )
  } else {
    root.append(
      redLine(`left:${axis - 0.5}px;top:${from}px;width:1px;height:${length}px;`),
      teeCapHorizontal(axis, from), teeCapHorizontal(axis, to),
    )
  }
  if (length >= LABEL_MIN_LINE) {
    const mid = (from + to) / 2
    root.append(distanceLabel(length, horizontal ? mid : axis, horizontal ? axis : mid))
  }
  return true
}

function outline(rect: DOMRect, color: string) {
  // 使用 outline 而非 content-box border，DOMRect 就是所量的框。
  return makeDiv(
    `position:absolute;left:${rect.left}px;top:${rect.top}px;
     width:${rect.width}px;height:${rect.height}px;outline:2px solid ${color};
     outline-offset:-1px;box-shadow:${HALO_OUTLINE};pointer-events:none;`,
  )
}

function drawSiblingDistance(root: HTMLElement, a: DOMRect, b: DOMRect) {
  root.append(outline(b, '#00A8B3'))
  const [left, right] = a.left < b.left ? [a, b] : [b, a]
  const [above, below] = a.top < b.top ? [a, b] : [b, a]
  const top = Math.max(a.top, b.top)
  const bottom = Math.min(a.bottom, b.bottom)
  const start = Math.max(a.left, b.left)
  const end = Math.min(a.right, b.right)

  // 斜對角兩軸都取中心點時數字會重疊。水平線對齊 A，垂直線對齊 B，
  // 延長線只連到對方最近的邊，不穿過內容。
  const y = top <= bottom ? (top + bottom) / 2 : a.top + a.height / 2
  const x = start <= end ? (start + end) / 2 : b.left + b.width / 2
  if (drawGuide(root, true, left.right, right.left, y) && top > bottom) {
    const bx = b === right ? b.left : b.right
    const by = b === below ? b.top : b.bottom
    root.append(extensionLine(`left:${bx - 1}px;top:${Math.min(y, by)}px;width:2px;height:${Math.abs(y - by)}px;`))
  }
  if (drawGuide(root, false, above.bottom, below.top, x) && start > end) {
    const ax = a === left ? a.right : a.left
    const ay = a === above ? a.bottom : a.top
    root.append(extensionLine(`left:${Math.min(x, ax)}px;top:${ay - 1}px;width:${Math.abs(x - ax)}px;height:2px;`))
  }
}

// A parent distance may include another control. Keep the measurement in
// the panel, but never draw the guide or its label across a nearby peer.
// Walk in both directions with a fixed budget even on very large lists.
function nearbyBoxes(element: Element): DOMRect[] {
  const boxes: DOMRect[] = []
  for (const key of ['previousElementSibling', 'nextElementSibling'] as const) {
    let peer = element[key]
    for (let count = 0; peer && count < 24; count++, peer = peer[key]) {
      if (peer.id === OVERLAY_ID) continue
      const box = peer.getBoundingClientRect()
      if (box.width && box.height && getComputedStyle(peer).visibility === 'visible') boxes.push(box)
    }
  }
  return boxes
}

function drawParentDistance(root: HTMLElement, rect: DOMRect, parent: DOMRect, peers: DOMRect[]) {
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const vertical = (from: number, to: number) =>
    !peers.some(p => p.left <= cx && cx <= p.right && p.top < to && p.bottom > from) &&
    drawGuide(root, false, from, to, cx)
  const horizontal = (from: number, to: number) =>
    !peers.some(p => p.top <= cy && cy <= p.bottom && p.left < to && p.right > from) &&
    drawGuide(root, true, from, to, cy)
  const guides = [
    vertical(parent.top, rect.top),
    vertical(rect.bottom, parent.bottom),
    horizontal(parent.left, rect.left),
    horizontal(rect.right, parent.right),
  ]
  if (guides.some(Boolean) && parent.width <= rect.width + MAX_LINE && parent.height <= rect.height + MAX_LINE) {
    root.append(makeDiv(
      `position:absolute;left:${parent.left}px;top:${parent.top}px;
       width:${parent.width}px;height:${parent.height}px;
       border:1px dashed rgba(124,58,237,.42);pointer-events:none;box-sizing:border-box;`,
    ))
  }
}

// 先排距離，再利用剩餘空間排元件標籤。窄間距以紅線和面板數值為準。
function placeLabels(root: HTMLElement, rect: DOMRect, sibling: DOMRect | null, peers: DOMRect[], label?: string) {
  const reserved = sibling ? [rect, sibling, ...peers] : [rect, ...peers]
  const widthLimit = root.clientWidth - 2
  const heightLimit = root.clientHeight - 2
  const fits = (box: DOMRect) =>
    box.left >= 2 && box.right <= widthLimit && box.top >= 2 && box.bottom <= heightLimit &&
    reserved.every(r => box.right + 2 <= r.left || box.left >= r.right + 2 ||
      box.bottom + 2 <= r.top || box.top >= r.bottom + 2)
  // 圖示或單行文字往往緊鄰同一顆按鈕內的其他內容，父距數字會遮到它們。
  // 比較兩個元素時仍保留能放得下的數字。
  const compact = !sibling && (rect.height <= 24 || rect.width <= 24)
  const labels = Array.from(root.querySelectorAll('.__ds-label'), node => ({ node, box: node.getBoundingClientRect() }))
  for (const { node, box } of labels) {
    if (!compact && fits(box)) reserved.push(box)
    else node.remove()
  }
  if (compact || !label || rect.width < BADGE_MIN_W || rect.height < BADGE_MIN_H) return

  const badge = makeDiv(
    `position:absolute;left:0;top:0;background:${SELECTION};color:white;padding:2px 7px;border-radius:5px;
     font-size:11px;font-weight:600;line-height:16px;font-variant-numeric:tabular-nums;
     display:inline-flex;align-items:center;gap:6px;z-index:1;
     box-shadow:0 0 0 1px rgba(255,255,255,.88),0 2px 6px rgba(30,17,71,.18);
     pointer-events:none;white-space:nowrap;`,
    label,
  )
  badge.className = '__ds-label'
  badge.prepend(makeDiv(
    `width:7px;height:7px;border:1.5px solid currentColor;border-radius:1px;transform:rotate(45deg);box-sizing:border-box;`,
  ))
  root.append(badge)
  const { width, height } = badge.getBoundingClientRect()
  const left = Math.max(4, Math.min(rect.left, widthLimit - width - 2))
  const candidates = [
    new DOMRect(left, rect.bottom + 6, width, height),
    new DOMRect(left, rect.top - height - 6, width, height),
  ]
  const position = candidates.find(fits)
  if (!position) badge.remove()
  else {
    badge.style.top = `${position.top}px`
    badge.style.left = `${position.left}px`
  }
}

export function drawOverlay({ element, mode, label, sibling }: DrawOptions) {
  const { rect, paddingBox: box, projectedPadding: pad, contentBox: content } = measureBox(element)
  const siblingRect = sibling && sibling !== element ? sibling.getBoundingClientRect() : null
  const parent = siblingRect ? null : measureParent(element)?.contentBox
  const peers = nearbyBoxes(element)
  const root = ensureRoot()
  root.dataset.mode = mode
  const selection = outline(rect, SELECTION)
  selection.dataset.dsSelection = ''
  root.replaceChildren(selection)
  for (const hatch of [
    paddingHatch(box.left, box.top, box.width, pad.top),
    paddingHatch(box.left, content.bottom, box.width, pad.bottom),
    paddingHatch(box.left, content.top, pad.left, content.height),
    paddingHatch(content.right, content.top, pad.right, content.height),
  ]) {
    if (hatch) root.append(hatch)
  }
  if (siblingRect) drawSiblingDistance(root, rect, siblingRect)
  else if (parent) drawParentDistance(root, rect, parent, peers)
  placeLabels(root, rect, siblingRect, peers, label)
}

export function drawLayerPreview(el: Element | null) {
  document.getElementById(OVERLAY_ID)?.querySelector('[data-ds-preview]')?.remove()
  if (!el?.isConnected || !el.getClientRects().length) return
  const box = outline(el.getBoundingClientRect(), '#0065ea')
  box.dataset.dsPreview = ''
  ensureRoot().append(box)
}
