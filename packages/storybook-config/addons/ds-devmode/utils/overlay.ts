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
 * - 短距離的數字移到線外，以引線指向間距中點。
 * - 數字或標籤跟選取框、另一元素或其他標籤重疊時，以量測對象為優先。
 */
import { measureBox } from './dom-geometry'
import { horizontal, measureSpacing, type Guide } from './spacing'
import type { InspectPayload } from '../constants'

const OVERLAY_ID = '__ds_devmode_overlay__'

// Threshold constants(對齊 Chrome inspector_overlay/tool_highlight.ts)
const BADGE_MIN_W = 18 // Chrome 同值:arrowWidth + 2 * arrowInset
const BADGE_MIN_H = 12 // 我們 redline 派 minimum;< 12 連 outline 視覺都太小,badge 多餘
const MAX_LINE = 200 // 超過此長度的 redline 無視覺價值且必跨過其他元件遮擋(常見:page-wide
// parent container 邊到元件 1000+ px),改 panel canonical(值在那裡)
// Trade-off vs 完整視覺:>200px 線視覺資訊量低,Panel 顯數字更實用

interface DrawOptions {
  element: Element
  mode: 'live' | 'pin'
  label?: string
  measures?: { guides: Guide[]; boxes: DOMRect[]; outer: DOMRect | null; other?: DOMRect }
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
export function getLabelsHidden(): boolean {
  return labelsHidden
}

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
  // DOMRect already includes transforms and zoom on the story body.
  // Mount beside it so those transforms are not applied to the overlay again.
  document.documentElement.appendChild(root)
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

const T_CAP = 6
const LINE_HALO = '0 0 0 1px rgba(255,255,255,.75)'
const LINE_STYLE = `position:absolute;background:${GUIDE};box-shadow:${LINE_HALO};`
const LABEL_STYLE = `position:absolute;transform:translate(-50%,-50%);
  background:#fff;color:#b91c30;padding:0 4px;border-radius:4px;
  font-weight:650;font-size:11px;line-height:16px;font-variant-numeric:tabular-nums;
  box-shadow:0 0 0 1px rgba(225,48,65,.4),0 1px 3px rgba(15,23,42,.12);
  white-space:nowrap;z-index:1;`
// A translucent leader joins a displaced label to the midpoint of its guide.
const EXTENSION_STYLE = `position:absolute;background:rgba(236,68,54,0.5);
  box-shadow:0 0 0 1px rgba(255,255,255,0.7);`

const outlineStyle = (color: string) =>
  `position:absolute;outline:2px solid ${color};outline-offset:-1px;box-shadow:${HALO_OUTLINE};pointer-events:none;`

const markStyles = {
  line: LINE_STYLE,
  cap: LINE_STYLE,
  value: LABEL_STYLE,
  extension: EXTENSION_STYLE,
  selection: outlineStyle(SELECTION),
  preview: outlineStyle(SELECTION) + ';outline-style:dashed;',
  compare: outlineStyle('#00A8B3'),
}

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

function outline(rect: DOMRect, color: string) {
  // 使用 outline 而非 content-box border，DOMRect 就是所量的框。
  return makeDiv(
    outlineStyle(color) +
      `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;`,
  )
}

type Area = { left: number; top: number; width: number; height: number }
const intersects = (a: Area, b: Area) =>
  a.left < b.left + b.width + 1 &&
  b.left < a.left + a.width + 1 &&
  a.top < b.top + b.height + 1 &&
  b.top < a.top + a.height + 1

// Position short-gap labels outside the gap, with a leader back to its midpoint.
// Use the same layout in the preview and on the unscaled thumbnail surface.
// No layout reads in this loop (it also runs during continuous zoom).
function dimensions(
  root: HTMLElement,
  guides: Guide[],
  target: DOMRect,
  other: DOMRect | undefined,
  occupied: Area[],
  width: number,
  height: number,
  scale = 1,
  left = 0,
  top = 0,
  hide = false,
  preview?: DOMRect,
) {
  // The canvas owns one stable node per mark across camera frames. In
  // ordinary stories, start after the outline and padding hatches.
  const projected = root.hasAttribute('data-uf-measures')
  let index = projected ? 0 : root.childElementCount
  function mark(type: keyof typeof markStyles, x: number, y: number, w?: number, h?: number) {
    let el = root.children[index++] as HTMLDivElement | undefined
    if (!el) {
      el = document.createElement('div')
      root.append(el)
    }
    if (el.dataset.mark !== type) {
      el.dataset.mark = type
      el.className = type === 'value' ? '__ds-label' : ''
      el.style.cssText = markStyles[type]
      el.toggleAttribute('data-ds-compare', type === 'compare')
      el.toggleAttribute('data-ds-preview', type === 'preview')
      delete el.dataset.dsGuide
      delete el.dataset.dsValue
      if (el.firstChild) el.textContent = ''
    }
    el.style.left = x + 'px'
    el.style.top = y + 'px'
    if (w !== undefined) el.style.width = w + 'px'
    if (h !== undefined) el.style.height = h + 'px'
    return el
  }
  // Put both outlines on the same plane. At overview scale even an 8px
  // product gap can be narrower than the halo of a single outline.
  const tight = other && (!guides.length || guides.some((g) => (g.to - g.from) * scale < 4))
  function border(type: 'selection' | 'compare', box: DOMRect) {
    const el = mark(type, box.left, box.top, box.width, box.height)
    const thin = Math.min(box.width, box.height) < 8
    el.style.outlineWidth = thin ? '1px' : '2px'
    // At small scales a label can be just a couple of screen pixels high.
    // Keep its edge outside the guide caps, without reducing the measured gap.
    el.style.outlineOffset = projected && !other && thin ? '0px' : tight && !thin ? '-2px' : '-1px'
    el.style.boxShadow = tight ? 'none' : HALO_OUTLINE
  }
  if (projected) border('selection', target)
  if (preview) mark('preview', preview.left, preview.top, preview.width, preview.height)
  // The peer outline belongs to the same surface as its guides, including
  // before the live iframe is ready. Its stroke stays in screen pixels.
  if (other) {
    occupied.push(other)
    border('compare', other)
    const [h, v] = guides
    if (h?.side === 'horizontal' && v?.side === 'vertical') {
      const bx = other.left > target.left ? other.left : other.right
      const by = other.top > target.top ? other.top : other.bottom
      const ax = target.left < other.left ? target.right : target.left
      const ay = target.top < other.top ? target.bottom : target.top
      const y = top + h.at * scale
      const x = left + v.at * scale
      mark('extension', bx - 1, Math.min(y, by), 2, Math.abs(y - by))
      mark('extension', Math.min(x, ax), ay - 1, Math.abs(x - ax), 2)
    }
  }
  const lines: Area[] = []
  for (const g of guides) {
    const value = g.to - g.from
    const length = value * scale
    if (g.kind !== 'compare' && (length <= 0 || value > MAX_LINE)) continue
    const h = horizontal(g.side)
    const start = (h ? left : top) + g.from * scale
    const end = start + length
    let at = (h ? top : left) + g.at * scale
    // Panning can push the shared midpoint offscreen while both facing
    // edges remain visible. Move only the stroke within that shared span.
    if (other) {
      const low = h ? Math.max(0, target.top, other.top) : Math.max(0, target.left, other.left)
      const high = h
        ? Math.min(height, target.bottom, other.bottom)
        : Math.min(width, target.right, other.right)
      if (low < high) at = (low + high) / 2
    }
    const x = h ? (start + end) / 2 : at
    const y = h ? at : (start + end) / 2
    const line = h
      ? mark('line', start, at - 0.5, length || 1, 1)
      : mark('line', at - 0.5, start, 1, length || 1)
    if (line.dataset.dsGuide !== g.side) line.dataset.dsGuide = g.side
    // A full-size end cap and its white rim can hide an entire facing
    // edge when the controls are only a few screen pixels tall.
    const extent = other
      ? Math.min(h ? target.height : target.width, h ? other.height : other.width)
      : projected
        ? h
          ? target.height
          : target.width
        : Infinity
    const cap = Math.min(T_CAP, Math.max(projected && !other ? 1 : 2, Math.floor(extent / 2)))
    const half = cap / 2
    for (const edge of [start, end]) {
      const tick = h ? mark('cap', edge - 0.5, at - half, 1, cap) : mark('cap', at - half, edge - 0.5, cap, 1)
      tick.style.boxShadow = cap < T_CAP ? 'none' : LINE_HALO
    }
    lines.push(
      h
        ? { left: start - 1, top: at - half, width: length + 2, height: cap }
        : { left: at - half, top: start - 1, width: cap, height: length + 2 },
    )
    if (hide) continue

    const w = 9 + String(Number(value.toFixed(2))).length * 7
    const gap = h ? target.height / 2 + 13 : target.width / 2 + w / 2 + 5
    const candidates = [[x, y]]
    const outside = g.side === 'left' || g.side === 'top' ? -1 : 1
    if (h) candidates.push([x + outside * (w / 2 + 5), y], [x, y - gap], [x, y + gap])
    else candidates.push([x, y + outside * 13], [x + gap, y], [x - gap, y])
    // When zoomed far out, leave room for the labels on the other axis.
    if (h) candidates.push([x + outside * (w + 6), y])
    else candidates.push([x, y + outside * 25])
    for (let i = 1; i <= 3; i++) {
      if (h) candidates.push([x, y - gap - i * 18], [x, y + gap + i * 18])
      else candidates.push([x + gap + i * (w + 3), y], [x - gap - i * (w + 3), y])
    }
    for (const [cx, cy] of candidates) {
      const box = { left: cx - w / 2, top: cy - 8, width: w, height: 16 }
      if (
        box.left < 2 ||
        box.left + w > width - 2 ||
        box.top < 2 ||
        box.top + 16 > height - 2 ||
        occupied.some((r) => intersects(box, r))
      )
        continue
      if (cx !== x || cy !== y)
        mark(
          'extension',
          Math.min(x, cx),
          Math.min(y, cy),
          Math.max(1, Math.abs(cx - x)),
          Math.max(1, Math.abs(cy - y)),
        )
      const badge = mark('value', cx, cy)
      if (badge.dataset.dsValue !== g.side) badge.dataset.dsValue = g.side
      const text = String(Number(value.toFixed(2)))
      if (badge.textContent !== text) badge.textContent = text
      occupied.push(box)
      break
    }
  }
  // Size badges must clear both ends of every line, even a 1px gap.
  occupied.push(...lines)
  while (root.childElementCount > index) root.lastElementChild!.remove()
}

export function projectMeasures(
  root: HTMLElement,
  spec: InspectPayload,
  scale: number,
  left: number,
  top: number,
  width: number,
  height: number,
  /** The numbers of the notes. They lie on the canvas below, so leave them bare. */
  numbers: Area[] = [],
) {
  const holes = numbers.map((r) => `M${r.left} ${r.top}h${r.width}v${r.height}h${-r.width}Z`).join('')
  root.style.clipPath = holes && `path(evenodd, "M0 0H${width}V${height}H0Z${holes}")`
  const project = (r: InspectPayload['rect']) =>
    new DOMRect(left + r.x * scale, top + r.y * scale, r.width * scale, r.height * scale)
  const selected = project(spec.rect)
  const other = spec.compareRect && project(spec.compareRect)
  dimensions(
    root,
    spec.guides ?? [],
    selected,
    other,
    [selected, ...numbers],
    width,
    height,
    scale,
    left,
    top,
    spec.labelsHidden,
    spec.previewRect && project(spec.previewRect),
  )
}

function placeLabel(root: HTMLElement, rect: DOMRect, reserved: Area[], label?: string) {
  if (!label || rect.width < BADGE_MIN_W || rect.height < BADGE_MIN_H) return
  const widthLimit = root.clientWidth - 2
  const heightLimit = root.clientHeight - 2
  const fits = (box: DOMRect) =>
    box.left >= 2 &&
    box.right <= widthLimit &&
    box.top >= 2 &&
    box.bottom <= heightLimit &&
    reserved.every((r) => !intersects(r, box))
  const badge = makeDiv(
    `position:absolute;left:0;top:0;background:${SELECTION};color:white;padding:2px 7px;border-radius:5px;
     font-size:11px;font-weight:600;line-height:16px;font-variant-numeric:tabular-nums;
     display:inline-flex;align-items:center;gap:6px;z-index:1;
     box-shadow:0 0 0 1px rgba(255,255,255,.88),0 2px 6px rgba(30,17,71,.18);
     pointer-events:none;white-space:nowrap;`,
    label,
  )
  badge.className = '__ds-label'
  badge.prepend(
    makeDiv(
      `width:7px;height:7px;border:1.5px solid currentColor;border-radius:1px;transform:rotate(45deg);box-sizing:border-box;`,
    ),
  )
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

export function drawOverlay({ element, mode, label, measures }: DrawOptions) {
  const { rect, paddingBox: box, projectedPadding: pad, contentBox: content } = measureBox(element)
  const { guides, boxes, other } = measures ?? measureSpacing(element, null)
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
  // A scaled thumbnail draws the comparison and guides on its outer surface.
  if (document.documentElement.hasAttribute('data-uf-projected')) return
  const occupied: Area[] = [rect, ...boxes]
  dimensions(root, guides, rect, other, occupied, root.clientWidth, root.clientHeight)
  placeLabel(root, rect, occupied, label)
}

export function drawLayerPreview(el: Element | null) {
  document.getElementById(OVERLAY_ID)?.querySelector('[data-ds-preview]')?.remove()
  if (!el?.isConnected || !el.getClientRects().length) return
  const box = outline(el.getBoundingClientRect(), '#0065ea')
  box.dataset.dsPreview = ''
  ensureRoot().append(box)
}
