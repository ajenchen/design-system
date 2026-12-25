import type { InspectPayload } from '../constants'

type Rect = InspectPayload['rect']
export type Side = 'top' | 'right' | 'bottom' | 'left'
export type Guide = {
  side: Side | 'horizontal' | 'vertical'
  kind: 'parent' | 'peer' | 'compare'
  from: number
  to: number
  at: number
}

export const horizontal = (side: Guide['side']) =>
  side === 'left' || side === 'right' || side === 'horizontal'

// Store original CSS coordinates. The thumbnail is a projection of the
// measurement, never the source of a distance.
export function spacing(rect: Rect, parent: Rect | null, peers: Rect[], compare?: Rect | null) {
  const { x, y, width, height } = rect
  const right = x + width
  const bottom = y + height
  const result: Guide[] = []
  if (compare) {
    const l = Math.max(x, compare.x)
    const r = Math.min(right, compare.x + compare.width)
    const t = Math.max(y, compare.y)
    const b = Math.min(bottom, compare.y + compare.height)
    if (l >= r)
      result.push({
        kind: 'compare',
        side: 'horizontal',
        from: r,
        to: l,
        at: t <= b ? (b + t) / 2 : y + height / 2,
      })
    if (t >= b)
      result.push({
        kind: 'compare',
        side: 'vertical',
        from: b,
        to: t,
        at: l <= r ? (l + r) / 2 : compare.x + compare.width / 2,
      })
    // An overlapping peer still owns the comparison. Nearest-neighbor
    // measurements resume only after the pointer leaves that peer.
    return result
  }

  // Choose the nearest facing edge with a non-empty orthogonal overlap.
  // A zero gap is meaningful. Do not extend a line through a closer control.
  for (const side of ['top', 'right', 'bottom', 'left'] as const) {
    const h = horizontal(side)
    const start = side === 'top' || side === 'left'
    const edge = start ? (h ? x : y) : h ? right : bottom
    const low = h ? y : x
    const high = h ? bottom : right
    let best: Guide | undefined
    function offer(other: Rect, kind: 'parent' | 'peer') {
      const first = Math.max(low, h ? other.y : other.x)
      const last = Math.min(high, h ? other.y + other.height : other.x + other.width)
      if (last <= first || other.width <= 0 || other.height <= 0) return
      const inner = kind === 'parent'
      const bound = (h ? other.x : other.y) + (start === inner ? 0 : h ? other.width : other.height)
      const from = start ? bound : edge
      const to = start ? edge : bound
      if (from > to || (best && best.to - best.from <= to - from)) return
      best = { side, kind, from, to, at: (first + last) / 2 }
    }
    for (const peer of peers) offer(peer, 'peer')
    if (parent) offer(parent, 'parent')
    if (best) result.push(best)
  }
  return result
}

export function comparison(guides: Guide[], other?: Rect): InspectPayload['siblingDistance'] {
  if (other && !guides.length) return { horizontal: null, vertical: null, overlap: true }
  const value = (side: Guide['side']) => {
    const g = guides.find((item) => item.side === side)
    return g ? g.to - g.from : null
  }
  const horizontal = value('horizontal')
  const vertical = value('vertical')
  return horizontal === null && vertical === null ? null : { horizontal, vertical }
}

// Inspect a bounded neighborhood. Layout-less wrappers participate in the
// enclosing flex/grid formatting context and have no edge of their own.
export function neighbors(element: Element) {
  const peers: Element[] = []
  let budget = 64
  function add(el: Element) {
    if (budget-- <= 0 || el.id === '__ds_devmode_overlay__') return
    const cs = getComputedStyle(el)
    if (cs.display === 'contents') {
      for (let leaf = el.firstElementChild; leaf && budget > 0; leaf = leaf.nextElementSibling) add(leaf)
    } else if (cs.visibility === 'visible' && cs.opacity !== '0' && el.getClientRects().length) {
      peers.push(el)
    }
  }
  let parent = element.parentElement
  const box = element.getBoundingClientRect()
  for (let node = element; parent && budget > 0; node = parent, parent = parent.parentElement) {
    const cs = getComputedStyle(parent)
    const grid = cs.display.includes('grid')
    const wrap = cs.display.includes('flex') && cs.flexWrap !== 'nowrap'
    for (const key of ['previousElementSibling', 'nextElementSibling'] as const) {
      let peer = node[key]
      for (let i = 0; peer && i < 24 && budget > 0; i++, peer = peer[key]) add(peer)
      // A wrapped neighbor can be an entire row or column away in DOM order.
      // Seek the first facing cell across tracks without subscribing every
      // cell of a large calendar/grid to the resize observer.
      if (!peer || (!grid && !wrap)) continue
      const columns = grid ? cs.gridAutoFlow.startsWith('column') : cs.flexDirection.startsWith('column')
      const vertical = columns !== cs.writingMode.startsWith('horizontal')
      for (; peer && budget > 0; peer = peer[key]) {
        const r = peer.getBoundingClientRect()
        if (
          vertical
            ? r.left >= box.right || r.right <= box.left || (r.bottom > box.top && r.top < box.bottom)
            : r.top >= box.bottom || r.bottom <= box.top || (r.right > box.left && r.left < box.right)
        )
          continue
        const before = peers.length
        add(peer)
        if (peers.length > before) break
      }
    }
    if (cs.display === 'contents') continue
    const r = parent.getBoundingClientRect()
    if (
      parent.id === 'storybook-root' ||
      parent === document.body ||
      r.width !== box.width ||
      r.height !== box.height ||
      r.x !== box.x ||
      r.y !== box.y
    )
      break
  }
  return { parent, peers }
}

// The same measurements drive the panel, the DOM overlay and the scaled canvas.
export function measureSpacing(el: Element, peer: Element | null) {
  const { parent, peers } = neighbors(el)
  const boxes = peers.map((item) => item.getBoundingClientRect())
  const outer = parent?.getBoundingClientRect() ?? null
  const other = peer?.getBoundingClientRect()
  const guides = spacing(el.getBoundingClientRect(), outer, boxes, other)
  return { guides, boxes, outer, other, siblingDistance: comparison(guides, other) }
}
