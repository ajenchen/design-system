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
export type MapData = { width: number; height: number; edges: Anchor[] }
type Journey = Flow['journeys'][number]
type Frame = { id: string; x: number; y: number; number: string; alternate: boolean }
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
  space: number,
  zoom: number,
  narrow: boolean,
  returns: boolean,
) {
  const pad = narrow ? 19 : 42
  const gap = narrow ? 156 : 110
  const keys = task.path.slice(Math.max(0, task.path.indexOf(task.displayFrom ?? graph.start)))
  const main = keys.length
  const count = narrow ? 1 : Math.max(1, Math.min(main, 4))
  const fit = Math.max(narrow ? 218 : 214, (space - 2 * pad - (count - 1) * gap) / count)
  const w = Math.floor(zoom ? zoom * data.width : Math.min(fit, 710))
  const h = Math.round((w * data.height) / data.width)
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
      paths.push({ from: i ? tail[i - 1] : root.id, to: id, kind: i ? 'go' : 'branch' })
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
    if (!edge) throw Error('觸發點待重新量測 ' + p.from + ' → ' + p.to)
    const sx = edge.key ? src.x + w - 30 : src.x + (edge.x! + edge.width! / 2) * scale
    const sy = edge.key ? src.y - 20 : src.y + ((edge.y! + edge.height! / 2) * h) / data.height
    let path = '',
      lx = 0,
      ly = 0
    const start = 'M ' + sx + ' ' + sy + ' '
    const mid = dst.x + w / 2
    if (narrow) {
      if (p.kind === 'go') {
        const ty = dst.y - 3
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
        const ex = right ? dst.x + w + 2 : dst.x - 2,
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
      const tx = dst.x - 3,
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
      const ty = dst.y - 3
      lx = dst.x + w * 0.74
      ly = dst.y - 88
      path = start + ' V ' + (ly - 55) + ' Q ' + sx + ' ' + ly + ' ' + lx + ' ' + ly + ' V ' + ty
    } else if (p.kind === 'resume') {
      const tx = dst.x + w * 0.5,
        ty = dst.y + h + 3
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
      const ty = dst.y + h + 3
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
