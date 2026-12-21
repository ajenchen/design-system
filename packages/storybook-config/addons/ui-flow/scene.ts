import type { Flow } from './replay'

export type Anchor = {
  from: string
  to: string
  action: string
  x?: number
  y?: number
  width?: number
  height?: number
  key?: string
}
export type MapData = {
  width: number
  height: number
  edges: Anchor[]
  images?: Record<string, string>
  specs?: Record<string, string>
  thumbs?: Record<string, string>
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

// A cached manifest can predate the current graph. Verify every transition,
// including hidden return paths, before using its positions or recorded specs.
export function validMap(graph: Flow, value: unknown): value is MapData {
  if (!record(value)) return false
  const { width, height, edges } = value
  if (!positive(width) || !positive(height) || !Number.isSafeInteger(width) || !Number.isSafeInteger(height))
    return false
  const ids = Object.keys(graph.nodes)
  if (!Array.isArray(edges) || edges.length !== ids.length - 1 + graph.links.length) return false
  for (const hashes of [value.images, value.specs, value.thumbs]) {
    // Older captures may omit either index. When present it covers the whole graph.
    if (hashes === undefined) continue
    if (!record(hashes) || Object.keys(hashes).length !== ids.length) return false
    for (const id of ids) {
      const hash = hashes[id]
      if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) return false
    }
  }
  // The same endpoints can have multiple actions. Don't depend on array order.
  const key = (from: string, to: string, action: string) => JSON.stringify([from, to, action])
  const expected = new Map<string, string | undefined>()
  for (const to of ids) {
    if (to === graph.start) continue
    const { from, action, trigger } = graph.nodes[to]
    if (!from || !action) return false
    expected.set(key(from, to, action), trigger?.key)
  }
  for (const { from, to, action, trigger } of graph.links) expected.set(key(from, to, action), trigger?.key)
  for (const edge of edges) {
    if (!record(edge)) return false
    const { from, to, action, x, y } = edge
    if (typeof from !== 'string' || typeof to !== 'string' || typeof action !== 'string') return false
    const id = key(from, to, action)
    if (edge.key !== expected.get(id) || !expected.delete(id)) return false
    if (edge.key !== undefined) {
      if (edge.key !== 'Escape' || ['x', 'y', 'width', 'height'].some((k) => k in edge)) return false
    } else if (
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      y < 0 ||
      !positive(edge.width) ||
      !positive(edge.height) ||
      x + edge.width > width ||
      y + edge.height > height
    )
      return false
  }
  return expected.size === 0
}

type Journey = Flow['journeys'][number]
type Frame = {
  id: string
  x: number
  y: number
  number: string
  alternate: boolean
}
type Line = {
  edge: Anchor
  path: string
  sx: number
  sy: number
  lx: number
  ly: number
  kind: 'go' | 'branch' | 'return' | 'resume'
  src: Frame
  dst: Frame
}

export function scene(
  graph: Flow,
  data: MapData,
  task: Journey,
  w: number,
  narrow: boolean,
  returns: boolean,
) {
  const pad = narrow ? 19 : 42
  const gap = narrow ? 156 : 110
  const keys = task.path.slice(Math.max(0, task.path.indexOf(task.displayFrom ?? graph.start)))
  const main = keys.length
  // Every wire is anchored to the same unrounded image as the live preview.
  // A fixed gap in scene space becomes a large visible miss at 400%.
  const h = (w * data.height) / data.width
  const scale = w / data.width
  const dx = w + gap
  const dy = h + (narrow ? gap : 164)
  const frames: Frame[] = []
  const paths: { from: string; to: string; kind: Line['kind'] }[] = []
  const number = (i: number) => String(i + 1).padStart(2, '0')
  for (const [i, id] of keys.entries()) {
    frames.push({
      id,
      x: pad + (narrow ? 0 : dx * i),
      y: 40 + (narrow ? dy * i : 0),
      number: number(i),
      alternate: false,
    })
    if (i) paths.push({ from: keys[i - 1], to: id, kind: 'go' })
  }
  let row = 1
  let rows = main
  for (const j of graph.journeys.filter((j) => j.branchOf === task.id)) {
    const tail = j.path.slice(j.path.findIndex((id, i) => task.path[i] !== id))
    if (!tail.length) continue
    const from = graph.nodes[tail[0]].from!
    const root = frames.find((f) => f.id === from)
    if (!root) throw Error('分支沒有顯示來源 ' + from)
    for (const [i, id] of tail.entries()) {
      if (frames.some((frame) => frame.id === id)) continue
      frames.push({
        id,
        x: narrow ? pad : root.x + dx * i,
        y: 40 + dy * (narrow ? rows++ : row),
        number: root.number + String.fromCharCode(96 + row) + (i ? String(i + 1) : ''),
        alternate: true,
      })
      paths.push({
        from: i ? tail[i - 1] : root.id,
        to: id,
        kind: i ? 'go' : 'branch',
      })
    }
    row++
  }
  for (const e of graph.links) {
    const src = frames.find((f) => f.id === e.from)
    const dst = frames.find((f) => f.id === e.to)
    if (!src || !dst) continue
    const resume =
      src.alternate && !dst.alternate && keys.indexOf(dst.id) > keys.indexOf(graph.nodes[src.id].from ?? '')
    if (resume || returns) paths.push({ ...e, kind: resume ? 'resume' : 'return' })
  }
  const width = Math.max(...frames.map((f) => f.x + w)) + pad
  const lines: Line[] = []
  for (const p of paths) {
    const src = frames.find((f) => f.id === p.from)!
    const dst = frames.find((f) => f.id === p.to)!
    const action = 'action' in p ? p.action : graph.nodes[p.to].action
    const edge = data.edges.find((e) => e.from === p.from && e.to === p.to && e.action === action)
    // Keep the frames and their links available while anchors are loading.
    if (!edge) continue
    const sx = edge.key ? src.x + w - 30 : src.x + (edge.x! + edge.width! / 2) * scale
    const sy = edge.key ? src.y - 20 : src.y + ((edge.y! + edge.height! / 2) * h) / data.height
    let path = '',
      lx = 0,
      ly = 0
    const start = 'M ' + sx + ' ' + sy + ' '
    const mid = dst.x + w / 2
    if (narrow) {
      if (p.kind === 'go') {
        const ty = dst.y
        lx = mid
        ly = dst.y - 66
        path =
          start +
          'C ' +
          sx +
          ' ' +
          (src.y + h + 44) +
          ' ' +
          mid +
          ' ' +
          (src.y + h - 14) +
          ' ' +
          mid +
          ' ' +
          ly +
          ' L ' +
          mid +
          ' ' +
          ty
      } else {
        const right = p.kind !== 'return',
          rx = right ? src.x + w + 12 : src.x - 12
        const ex = right ? dst.x + w : dst.x,
          ey = dst.y + h * 0.58
        lx = src.x + (right ? 0.74 : 0.26) * w
        ly = src.y + h + 31
        path =
          start +
          'L ' +
          sx +
          ' ' +
          (ly - 14) +
          ' Q ' +
          sx +
          ' ' +
          ly +
          ' ' +
          (sx + (right ? 12 : -12)) +
          ' ' +
          ly +
          ' H ' +
          rx +
          ' V ' +
          ey +
          ' H ' +
          ex
      }
    } else if (p.kind === 'go') {
      const tx = dst.x,
        ty = dst.y + h * 0.47
      lx = dst.x - gap / 2
      ly = ty
      path =
        start +
        ' C ' +
        (sx + (tx - sx) * 0.44) +
        ' ' +
        sy +
        ' ' +
        (lx - 100) +
        ' ' +
        ty +
        ' ' +
        lx +
        ' ' +
        ty +
        ' H ' +
        tx
    } else if (p.kind === 'branch') {
      const ty = dst.y
      lx = dst.x + w * 0.74
      ly = dst.y - 88
      path = start + ' V ' + (ly - 55) + ' Q ' + sx + ' ' + ly + ' ' + lx + ' ' + ly + ' V ' + ty
    } else if (p.kind === 'resume') {
      const tx = dst.x + w * 0.5,
        ty = dst.y + h
      lx = tx
      ly = src.y + h * 0.47
      path =
        start +
        'C ' +
        (sx + 100) +
        ' ' +
        sy +
        ' ' +
        (src.x + w - 55) +
        ' ' +
        ly +
        ' ' +
        (src.x + w + 20) +
        ' ' +
        ly +
        ' H ' +
        (tx - 22) +
        ' Q ' +
        tx +
        ' ' +
        ly +
        ' ' +
        tx +
        ' ' +
        (ly - 22) +
        ' V ' +
        ty
    } else {
      const back = src.x > dst.x
      const ty = dst.y + h
      const tx = dst.x + w * (back ? (src.x - dst.x > dx || src.alternate ? 0.42 : 0.68) : 0.38)
      ly = src.y + h + 40 + (src.alternate ? 16 : back && src.x - dst.x > dx ? 42 : 0)
      lx = src.x + (back ? -gap / 2 : w + gap / 2)
      if (!back) lx = (sx + tx) / 2
      path =
        start +
        'V ' +
        (ly - 16) +
        ' Q ' +
        sx +
        ' ' +
        ly +
        ' ' +
        (sx + (back ? -16 : 16)) +
        ' ' +
        ly +
        ' H ' +
        (tx + (back ? 16 : -16)) +
        ' Q ' +
        tx +
        ' ' +
        ly +
        ' ' +
        tx +
        ' ' +
        (ly - 16) +
        ' V ' +
        ty
    }
    lines.push({ edge, path, sx, sy, lx, ly, src, dst, kind: p.kind })
  }
  return {
    width,
    height: Math.max(...frames.map((f) => f.y + h)) + (returns ? 102 : 48),
    w,
    h,
    frames,
    lines,
  }
}
