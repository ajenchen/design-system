import type { InspectPayload } from '../constants'

const px = (value: string) => Number.parseFloat(value) || 0
type Edges = InspectPayload['padding']

function inset(rect: DOMRect, edges: Edges) {
  return new DOMRect(
    rect.left + edges.left,
    rect.top + edges.top,
    Math.max(0, rect.width - edges.left - edges.right),
    Math.max(0, rect.height - edges.top - edges.bottom),
  )
}

// clientLeft / clientTop 包含同一側捲軸。offset、client 皆為整數，
// 差值只用於取捲軸厚度，不可拿來取代含小數的 DOMRect。
function scrollbarInsets(el: Element, border: Edges): Edges {
  const start = { top: 0, left: 0, bottom: 0, right: 0 }
  if (!(el instanceof HTMLElement) || el === document.documentElement) return start
  if (el.clientWidth === 0 && el.clientHeight === 0 && getComputedStyle(el).display === 'inline') return start

  const horizontal = Math.max(0, el.offsetWidth - el.clientWidth - Math.round(border.left + border.right))
  const vertical = Math.max(0, el.offsetHeight - el.clientHeight - Math.round(border.top + border.bottom))
  const left = Math.min(horizontal, Math.max(0, el.clientLeft - Math.round(border.left)))
  const top = Math.min(vertical, Math.max(0, el.clientTop - Math.round(border.top)))
  return { top, right: horizontal - left, bottom: vertical - top, left }
}

type Box = { x: number; y: number; width: number; height: number }
export const sameBox = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) <= 1 &&
  Math.abs(a.y - b.y) <= 1 &&
  Math.abs(a.width - b.width) < 1 &&
  Math.abs(a.height - b.height) < 1

// DOMRect includes transforms on the element and its ancestors. Computed
// padding and borders stay in CSS units for handoff. Only project the drawing
// and content edges. An outer Storybook iframe already scales both together.
function boxProjection(el: Element) {
  let x = (el as Element & { currentCSSZoom?: number }).currentCSSZoom ?? 1
  let y = x
  for (let node: Element | null = el; node; node = node.parentElement) {
    const cs = getComputedStyle(node)
    if (cs.transform !== 'none') {
      const m = new DOMMatrixReadOnly(cs.transform)
      // Keep axis-aligned 3D translations and reflections. Skip rotations,
      // shear and perspective where a bounding rectangle loses the axes.
      if (m.b || m.c || m.m13 || m.m23 || m.m31 || m.m32 || !m.a || !m.d) continue
      if (m.m14 || m.m24 || m.m34 || m.m44 !== 1) continue
      x *= m.a
      y *= m.d
    }
    if (cs.scale && cs.scale !== 'none') {
      const [sx, sy = sx] = cs.scale.split(' ').map(Number)
      if (sx && sy) {
        x *= sx
        y *= sy
      }
    }
  }
  return (e: Edges) => ({
    top: y < 0 ? -y * e.bottom : y * e.top,
    right: x < 0 ? -x * e.left : x * e.right,
    bottom: y < 0 ? -y * e.top : y * e.bottom,
    left: x < 0 ? -x * e.right : x * e.left,
  })
}

// 畫布與面板共用同一份幾何資訊。padding 斜紋從邊框內側開始，
// 量父層距離時再扣內距。結果會包含 flex/grid 對齊或定位的影響，並非 CSS margin。
export function measureBox(el: Element) {
  const cs = getComputedStyle(el)
  const rect = el.getBoundingClientRect()
  const padding = {
    top: px(cs.paddingTop), right: px(cs.paddingRight),
    bottom: px(cs.paddingBottom), left: px(cs.paddingLeft),
  }
  const border = {
    top: px(cs.borderTopWidth), right: px(cs.borderRightWidth),
    bottom: px(cs.borderBottomWidth), left: px(cs.borderLeftWidth),
  }
  const gutter = scrollbarInsets(el, border)
  const project = boxProjection(el)
  const projectedPadding = project(padding)
  const paddingBox = inset(rect, project({
    top: border.top + gutter.top, right: border.right + gutter.right,
    bottom: border.bottom + gutter.bottom, left: border.left + gutter.left,
  }))
  const contentBox = inset(paddingBox, projectedPadding)
  return { rect, padding, border, projectedPadding, paddingBox, contentBox }
}

export function measureParent(el: Element) {
  let parent = el.parentElement
  while (parent && getComputedStyle(parent).display === 'contents') parent = parent.parentElement
  return parent ? measureBox(parent) : null
}

export function measureElement(el: Element): InspectPayload {
  const cs = getComputedStyle(el)
  const { rect: r, padding, border, contentBox } = measureBox(el)
  const parent = measureParent(el)
  const pr = parent?.rect
  const content = parent?.contentBox
  return {
    tag: el.tagName.toLowerCase(),
    className: el.getAttribute('class') ?? '',
    id: el.id,
    rect: { x: r.left, y: r.top, width: r.width, height: r.height },
    contentRect: { width: contentBox.width, height: contentBox.height },
    parentRect: pr ? { x: pr.left, y: pr.top, width: pr.width, height: pr.height } : null,
    distancesToParent: content ? {
      top: r.top - content.top,
      right: content.right - r.right,
      bottom: content.bottom - r.bottom,
      left: r.left - content.left,
    } : null,
    padding,
    margin: {
      top: px(cs.marginTop), right: px(cs.marginRight),
      bottom: px(cs.marginBottom), left: px(cs.marginLeft),
    },
    border,
    position: { type: cs.position, top: cs.top, right: cs.right, bottom: cs.bottom, left: cs.left },
    computed: {},
    tokenUsage: [],
  }
}
