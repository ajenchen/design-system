// Capture in the screenshot's document. Only the browser knows which painted
// element wins through stacking, scrolling, clipping and pointer-events.
export function hitRegions(index: (el: Element) => number): number[][] {
  const elements = document.getElementsByTagName('*')
  if (elements.length > 8000) return []
  const rects: number[][] = []
  const ys = new Set([0, innerHeight])
  for (const el of Array.from(elements)) {
    // Group vector paint into the same icon as component picking. Exact
    // SVG paths are selected in the live document, never inferred from a box.
    if (el instanceof SVGElement && el.ownerSVGElement) continue
    const style = getComputedStyle(el)
    if (style.pointerEvents === 'none' || style.visibility === 'hidden') continue
    for (const box of Array.from(el.getClientRects())) {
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
    const el = document.elementFromPoint(x, y)
    return el?.closest('svg') ?? el
  }
  let rows: number[][] = []
  const ids = new Map<Element, number>()
  function sample(l: number, t: number, r: number, b: number, depth = 0) {
    if (budget < 5) return
    budget -= 5
    const x = (l + r) / 2,
      y = (t + b) / 2
    // Probe inside the cell. Browser hit testing on a fractional edge
    // may include a neighbouring pixel.
    const dx = Math.min(1.05, (r - l) / 4),
      dy = Math.min(1.05, (b - t) / 4)
    const hit = at(x, y)
    const same = (a: number, c: number) => at(a, c) === hit
    if (!same(l + dx, t + dy) || !same(r - dx, t + dy) || !same(l + dx, b - dy) || !same(r - dx, b - dy)) {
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
