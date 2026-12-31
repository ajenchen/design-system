import { layerFromPoint } from '../ds-devmode/utils/layers'

// Capture in the screenshot's document. Only the browser knows which painted
// element wins through stacking, scrolling, clipping and pointer-events.
export function hitRegions(index: (el: Element) => number): number[][] {
  const elements = document.getElementsByTagName('*')
  if (elements.length > 8000) return []
  const rects: number[][] = []
  const ys = new Set([0, innerHeight])
  // Edges of every box are cell edges, so a cell can only hold two layers
  // where a shape departs from its box. Probe the corners of those cells only.
  const shaped: number[][] = []
  const turned = new Set<Element>()
  for (const el of Array.from(elements)) {
    // Group vector paint into the same icon as component picking. Exact
    // SVG paths are selected in the live document, never inferred from a box.
    if (el instanceof SVGElement && el.ownerSVGElement) continue
    const style = getComputedStyle(el)
    if (style.pointerEvents === 'none' || style.visibility === 'hidden') continue
    const radii = [
      style.borderTopLeftRadius,
      style.borderTopRightRadius,
      style.borderBottomRightRadius,
      style.borderBottomLeftRadius,
    ].flatMap((value) => value.split(' ').map((part) => (part.endsWith('%') ? Infinity : parseFloat(part) || 0)))
    const radius = Math.max(...radii)
    const irregular =
      el instanceof SVGElement ||
      style.clipPath !== 'none' ||
      style.perspective !== 'none' ||
      (style.transform !== 'none' && !/^matrix\(1, 0, 0, 1, /.test(style.transform)) ||
      style.rotate !== 'none' ||
      style.scale !== 'none' ||
      (el.parentElement !== null && turned.has(el.parentElement))
    if (irregular) turned.add(el)
    // Generated boxes can extend a touch target beyond the element. They have
    // no rectangle of their own, only their used offsets.
    let reach = -1
    for (const pseudo of ['::before', '::after']) {
      const extra = getComputedStyle(el, pseudo)
      if (extra.content === 'none' || extra.content === 'normal' || extra.pointerEvents === 'none') continue
      const offsets = [extra.left, extra.top, extra.right, extra.bottom].map((value) => -(parseFloat(value) || 0))
      reach = Math.max(reach, extra.position === 'static' ? 0 : Math.max(0, ...offsets))
    }
    // List markers and text that leaves its own box are hit as the element too.
    if (style.display === 'list-item' && style.listStylePosition === 'outside' && style.listStyleType !== 'none') {
      const { left, top, right, bottom } = el.getBoundingClientRect()
      shaped.push([left - 48, top, right + 48, bottom])
    }
    if (style.display === 'contents' || el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
      for (const node of Array.from(el.childNodes)) {
        if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue?.trim()) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const { left, top, right, bottom } of Array.from(range.getClientRects()))
          shaped.push([left, top, right, bottom])
      }
    for (const box of Array.from(el.getClientRects())) {
      if (irregular || reach >= 0) {
        const more = Math.max(0, reach)
        shaped.push([box.left - more, box.top - more, box.right + more, box.bottom + more])
      } else if (radius) {
        const w = Math.min(radius, box.width / 2) + 1
        const h = Math.min(radius, box.height / 2) + 1
        for (const x of [box.left, box.right - w])
          for (const y of [box.top, box.bottom - h]) shaped.push([x, y, x + w, y + h])
      }
      const l = Math.max(0, box.left),
        r = Math.min(innerWidth, box.right)
      const t = Math.max(0, box.top),
        b = Math.min(innerHeight, box.bottom)
      if (!(l < r && t < b)) continue
      if (rects.length >= 3000) return []
      rects.push([l, t, r, b])
      ys.add(t)
      ys.add(b)
    }
  }

  // Keep capture deterministic. Mixed edges or an exhausted probe budget leave
  // a hole for live inspection, never a guessed layer covering the hole.
  let budget = 60000
  const mixed: number[][] = []
  const blocks: number[][] = []
  const regions = new Map<string, number[]>()
  const at = (x: number, y: number) => {
    const el = layerFromPoint(x, y)
    return el?.closest('svg') ?? el
  }
  let rows: number[][] = []
  const ids = new Map<Element, number>()
  function sample(l: number, t: number, r: number, b: number, depth = 0) {
    // A box edge may round to a neighbouring pixel, so thin cells stay exact.
    const plain =
      Math.min(r - l, b - t) > 3 &&
      !shaped.some(([left, top, right, bottom]) => left < r && right > l && top < b && bottom > t)
    const cost = plain ? 1 : 5
    if (budget < cost) return
    budget -= cost
    const x = (l + r) / 2,
      y = (t + b) / 2
    // Probe inside the cell. Browser hit testing on a fractional edge
    // may include a neighbouring pixel.
    const dx = Math.min(1.05, (r - l) / 4),
      dy = Math.min(1.05, (b - t) / 4)
    const hit = at(x, y)
    const same = (a: number, c: number) => at(a, c) === hit
    if (plain) {
      if (!hit) return
    } else if (!same(l + dx, t + dy) || !same(r - dx, t + dy) || !same(l + dx, b - dy) || !same(r - dx, b - dy)) {
      if (depth === 0) mixed.push([l, t, r, b])
      if (depth === 0 || depth >= 5 || Math.max(r - l, b - t) <= 1) return
      if (r - l >= b - t) {
        sample(l, t, x, b, depth + 1)
        sample(x, t, r, b, depth + 1)
      } else {
        sample(l, t, r, y, depth + 1)
        sample(l, y, r, b, depth + 1)
      }
      return
    }
    if (!hit) return
    if (!ids.has(hit)) ids.set(hit, index(hit))
    const id = ids.get(hit)!
    if (id >= 0) rows.push([l, t, r, b, id])
  }

  const sorted = (values: Iterable<number>) => [...values].sort((a, b) => a - b)
  const edges = sorted(ys)
  for (let i = 1; i < edges.length; i++) {
    const t = edges[i - 1],
      b = edges[i]
    const changes = rects.filter(([, top, , bottom]) => t === top || t === bottom)
    const xs = new Set([0, innerWidth])
    for (const [left, top, right, bottom] of rects) {
      if (top >= b || bottom <= t) continue
      xs.add(left)
      xs.add(right)
    }
    const cuts = sorted(xs)
    for (let j = 1; j < cuts.length; j++) {
      const l = cuts[j - 1],
        r = cuts[j]
      // Do not let unrelated rows (e.g. icons on the opposite side of
      // a table) split the whole viewport into thousands of tiny strips.
      const key = l + ',' + r
      const old = regions.get(key)
      if (old && old[3] === t && !changes.some(([a, , c]) => a < r && c > l)) old[3] = b
      else {
        const box = [l, t, r, b]
        regions.set(key, box)
        if (blocks.length >= 12000) return []
        blocks.push(box)
      }
    }
  }

  for (const [l, t, r, b] of blocks) sample(l, t, r, b)
  // Refine mixed corners last, after testing the whole screen once.
  for (const [l, t, r, b] of mixed) sample(l, t, r, b, 1)
  // Merge only full shared edges of the same leaf. Bounds are half-open.
  for (const axis of [0, 1]) {
    const k = 1 - axis
    rows.sort((a, b) => a[4] - b[4] || a[k] - b[k] || a[k + 2] - b[k + 2] || a[axis] - b[axis])
    const merged: number[][] = []
    for (const row of rows) {
      const prev = merged.at(-1)
      if (
        prev &&
        prev[4] === row[4] &&
        prev[k] === row[k] &&
        prev[k + 2] === row[k + 2] &&
        prev[axis + 2] === row[axis]
      )
        prev[axis + 2] = row[axis + 2]
      else merged.push(row)
    }
    rows = merged
  }
  return rows
}
