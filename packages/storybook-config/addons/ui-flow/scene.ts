import { lead, noteGap, noteHeight, noteScale, placeBadges, placeNotes, segments, type NotePlace } from './notes.js'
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
  /** Measured note targets, in the order each state declares them. */
  notes?: Record<string, Box[]>
}
export type Box = { x: number; y: number; width: number; height: number }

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
  // A note without a measured target must never be drawn at a guessed position.
  const notes = record(value.notes) ? value.notes : {}
  for (const id of ids) {
    const boxes = notes[id] ?? []
    if (!Array.isArray(boxes) || boxes.length !== (graph.nodes[id].notes?.length ?? 0)) return false
    for (const box of boxes)
      if (
        !record(box) ||
        !positive(box.width) ||
        !positive(box.height) ||
        ![box.x, box.y].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)
      )
        return false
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
  notes: NotePlace[]
}
type Line = {
  edge: Anchor
  path: string
  /** The last bit of the path, under the arrow. */
  end: string
  sx: number
  sy: number
  lx: number
  ly: number
  /** A label too long for the narrowest gap hangs from here, next to the arrow, and grows away from it. */
  hang?: number
  kind: 'go' | 'branch' | 'return' | 'resume'
  src: Frame
  dst: Frame
}

// Every link names its action. The step that leads to a screen takes it from that screen.
type Path = { from: string; to: string; kind: Line['kind']; action?: string }

// Only optional links depend on the keyboard demo. A declared primary
// transition is part of the path required to reach its destination.
function routes(graph: Flow, task: Journey) {
  const keys = task.path.slice(Math.max(0, task.path.indexOf(task.displayFrom ?? graph.start)))
  const branches = graph.journeys
    .filter((j) => j.branchOf === task.id)
    .map((j) => j.path.slice(j.path.findIndex((id, i) => task.path[i] !== id)))
  const visible = new Set([...keys, ...branches.flat()])
  const links: { link: Flow['links'][number]; kind: Line['kind'] }[] = []
  for (const link of graph.links) {
    const { from, to, trigger } = link
    if (!visible.has(from) || !visible.has(to)) continue
    if (trigger?.key && graph.nodes[from].keyboardDemo !== true) continue
    // A second control for the same step is not a way back. The wire that
    // opens a branch has its own row and stays as it was.
    const again = graph.nodes[to].from === from && !branches.some((tail) => tail[0] === to)
    const resume = !keys.includes(from) && keys.indexOf(to) > keys.indexOf(graph.nodes[from].from ?? '')
    links.push({ link, kind: again ? 'go' : resume ? 'resume' : 'return' })
  }
  return { keys, branches, links }
}

export function hasReturnPaths(graph: Flow) {
  return graph.journeys.some(
    (task) => !task.branchOf && routes(graph, task).links.some(({ kind }) => kind === 'return'),
  )
}

/** The first number on each screen. One count runs through the whole flow in
 * reading order, so a number never means two notes. */
export function noteNumbers(graph: Flow, scenes: { frames: Frame[] }[]) {
  const first: Record<string, number> = {}
  let next = 1
  for (const { frames } of scenes)
    for (const { id } of [...frames].sort((a, b) => (a.number < b.number ? -1 : 1))) {
      if (first[id]) continue
      first[id] = next
      next += graph.nodes[id].notes?.length ?? 0
    }
  return first
}

export const hasNotes = (graph: Flow) => Object.values(graph.nodes).some((node) => node.notes?.length)

// Labels counter-scale up to this ratio, so reserve their largest height.
// They wrap where their words run out of room: 76px on a way forward, 126px on a
// way back to the main route. Wide glyphs take about twice the room of a Latin letter.
export const maxLabelScale = 2.35
const textWidth = (action = '') =>
  Array.from(action).reduce((sum, c) => sum + (c.codePointAt(0)! > 0x2e7f ? 13 : 7.5), 0)
export function labelHeight(action = '', room = 104) {
  return (textWidth(action) > room ? 46 : 28) * maxLabelScale
}

/** Rows move apart only where a screen has more to say than the room below it. */
export function scene(graph: Flow, data: MapData, task: Journey, w: number, returns: boolean) {
  const first = draw(graph, data, task, w, returns, 0)
  let next = first
  for (let tries = 0, spread = 0; next.short && tries < 12; tries++)
    next = draw(graph, data, task, w, returns, (spread += next.short))
  return next.short ? first : next
}

function draw(graph: Flow, data: MapData, task: Journey, w: number, returns: boolean, spread: number) {
  // Every column of a flow with notes gets the same gap, wide enough for text.
  const noted = hasNotes(graph)
  const gap = noted ? noteGap(w) : 110
  const pad = noted ? gap : 42
  const { keys, branches, links } = routes(graph, task)
  // Every wire is anchored to the same unrounded image as the live preview.
  // A fixed gap in scene space becomes a large visible miss at 400%.
  const h = (w * data.height) / data.width
  const scale = w / data.width
  const dx = w + gap
  const dy = h + 164 + spread
  const frames: Frame[] = []
  const paths: Path[] = []
  const number = (i: number) => String(i + 1).padStart(2, '0')
  for (const [i, id] of keys.entries()) {
    frames.push({
      id,
      x: pad + dx * i,
      y: 40,
      number: number(i),
      alternate: false,
      notes: [],
    })
    if (i) paths.push({ from: keys[i - 1], to: id, kind: 'go' })
  }
  let row = 1
  for (const tail of branches) {
    if (!tail.length) continue
    const from = graph.nodes[tail[0]].from!
    const root = frames.find((f) => f.id === from)
    if (!root) throw Error('分支沒有顯示來源 ' + from)
    for (const [i, id] of tail.entries()) {
      if (frames.some((frame) => frame.id === id)) continue
      frames.push({
        id,
        x: root.x + dx * i,
        y: 40 + dy * row,
        number: root.number + String.fromCharCode(96 + row) + (i ? String(i + 1) : ''),
        alternate: true,
        notes: [],
      })
      paths.push({
        from: i ? tail[i - 1] : root.id,
        to: id,
        kind: i ? 'go' : 'branch',
      })
    }
    row++
  }
  // Returns come last and keep their place when hidden, so the toggle never
  // shifts anything the reader is looking at.
  const every = [
    ...paths,
    ...links.filter(({ kind }) => kind !== 'return').map(({ link, kind }): Path => ({ ...link, kind })),
    ...links.filter(({ kind }) => kind === 'return').map(({ link, kind }): Path => ({ ...link, kind })),
  ]
  const laneOf = new Map<string, number>()
  type Shared = { lane: number; drop: number; bottom: number }
  const dropOf = new Map<string, Shared>()
  const lastOf = new Map<string, Shared>()
  const laneKey = (p: Path) => JSON.stringify([p.from, p.to, p.kind, p.action])
  const pairKey = (p: Path) => JSON.stringify([p.from, p.to])
  const actionOf = (p: { to: string; action?: string }): string | undefined =>
    p.action ?? graph.nodes[p.to].action
  const used = new Map<string, number>()
  for (const p of every) {
    if (p.kind !== 'return') continue
    const lane = used.get(p.from) ?? 0
    used.set(p.from, lane + 1)
    laneOf.set(laneKey(p), lane)
  }
  // Two controls on one screen can lead to the same screen. Each later wire
  // runs below the label of the one before it.
  for (const p of every) {
    if (p.kind !== 'resume' && p.kind !== 'go') continue
    const last = lastOf.get(pairKey(p))
    const half = labelHeight(actionOf(p), p.kind === 'go' ? 76 : 126) / 2
    const drop = last ? last.bottom + half : 0
    const own = { lane: last ? last.lane + 1 : 0, drop, bottom: drop + half }
    lastOf.set(pairKey(p), own)
    dropOf.set(laneKey(p), own)
  }
  const width = Math.max(...frames.map((f) => f.x + w)) + pad
  // Keep the frames and their links available while anchors are loading.
  const wired = every.flatMap((p) => {
    const src = frames.find((f) => f.id === p.from)!
    const dst = frames.find((f) => f.id === p.to)!
    const action = actionOf(p)
    const edge = data.edges.find((e) => e.from === p.from && e.to === p.to && e.action === action)
    if (!edge) return []
    const sx = edge.key ? src.x + w - 30 : src.x + (edge.x! + edge.width! / 2) * scale
    const sy = edge.key ? src.y - 20 : src.y + ((edge.y! + edge.height! / 2) * h) / data.height
    return [{ p, src, dst, action, edge, sx, sy }]
  })
  // Branches run straight down from their controls. Where two controls sit
  // almost above each other, the higher wire steps aside by one lane, so it
  // also clears the dot below it. Wires from the same dot share their way.
  const laneWidth = 14
  const stepOf = new Map<Path, { x: number; path: string }>()
  for (const { id } of frames) {
    const placed: { x: number; sx: number; sy: number; path: string }[] = []
    const leaving = wired.filter(({ p }) => p.kind === 'branch' && p.from === id)
    for (const { p, sx, sy } of leaving.sort((a, b) => b.sy - a.sy)) {
      const same = placed.find((o) => o.sx === sx && o.sy === sy)
      const close = (x: number) => placed.find((o) => Math.abs(o.x - x) < laneWidth - 0.01)
      const first = close(sx)
      let x = sx
      let path = ''
      if (!same && first) {
        const side = sx > first.x ? laneWidth : -laneWidth
        for (let o: typeof first | undefined = first; o; o = close(x)) x = o.x + side
        const turn = Math.min(28, first.sy - sy)
        path = `C ${sx} ${sy + turn / 2} ${x} ${sy + turn / 2} ${x} ${sy + turn} `
      }
      const step = same ?? { x, sx, sy, path }
      if (!same) placed.push(step)
      stepOf.set(p, step)
    }
  }
  // Labels keep their size while the gap shrinks with the plane, to 68px before they
  // are hidden. Centered there, anything over two wide glyphs would cover the arrow. It
  // hangs next to the arrow instead and may reach over the edge of the screen before.
  const smallest = 0.62
  const hangs = (p: Path) => p.kind === 'go' && !noted && textWidth(actionOf(p)) > 28
  // Where the wires between two screens arrive, clear of every control a label could cover.
  const arrive = (p: Path, dst: Frame) => {
    // Move up only when the last of several wires would miss the image.
    const usual = Math.min(h * 0.47, h - 14 - lastOf.get(pairKey(p))!.drop)
    const wires = wired.filter((o) => o.p.kind === 'go' && pairKey(o.p) === pairKey(p))
    // Covers the label and the dot, both as large as they get on the plane.
    const covers = (o: (typeof wired)[number], at: number) => {
      const left = dst.x - 36 - (Math.min(92, textWidth(o.action) + 18) - 11) / smallest
      const reach = (labelHeight(o.action, 76) / maxLabelScale / 2 + 11) / smallest
      return wired.some(
        ({ sx, sy }) => sx > left - 11 / smallest && sx < dst.x && Math.abs(sy - dst.y - at) < reach,
      )
    }
    const from = (start: number) => {
      const places = new Map<string, number>()
      let shift = 0
      for (const o of wires) {
        const { drop } = dropOf.get(laneKey(o.p))!
        while (hangs(o.p) && covers(o, start + drop + shift) && start + drop + shift <= h - 14) shift++
        if (start + drop + shift > h - 14) return
        places.set(laneKey(o.p), start + drop + shift)
      }
      return places
    }
    for (let step = 0; step < h; step++)
      for (const start of [usual + step, usual - step]) {
        const places = start >= 14 && from(start)
        if (places) return places.get(laneKey(p))!
      }
    return usual + dropOf.get(laneKey(p))!.drop
  }
  const lines: Line[] = []
  for (const { p, src, dst, action, edge, sx, sy } of wired) {
    let path = '',
      lx = 0,
      ly = 0
    const step = stepOf.get(p)
    const start = 'M ' + sx + ' ' + sy + ' ' + (step?.path ?? '')
    // Where the wire runs down from.
    const run = step?.x ?? sx
    if (p.kind === 'branch') {
      // The entire strip above a frame belongs to its independently scaled
      // Play link. Use the existing gutter and enter the side of the image.
      const lane = dst.x - 34
      const ty = dst.y + h * 0.44
      lx = dst.x + w / 2
      ly = dst.y - 84
      if (dst.y > src.y + dy + 1) {
        // Another branch already occupies the row below this source.
        // Bypass it on the right before crossing in the destination row gap.
        const bypass = src.x + w + 30
        path = start + `V ${src.y + h + 32} H ${bypass} V ${ly} `
      } else {
        const bottom = src.y + h
        path =
          start +
          `V ${bottom + 4} C ${run} ${bottom + 30} ${lx} ${bottom + 30} ${lx} ${ly - 12} ` +
          `Q ${lx} ${ly} ${lx - 12} ${ly} `
      }
      path += `H ${lane + 12} Q ${lane} ${ly} ${lane} ${ly + 12} V ${ty} H ${dst.x}`
    } else if (p.kind === 'go') {
      const tx = dst.x,
        ty = dst.y + arrive(p, dst)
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
    } else if (p.kind === 'resume') {
      // Step right far enough to pass a short label.
      const { lane, drop } = dropOf.get(laneKey(p))!
      const tx = dst.x + Math.min(w * 0.5 + 56 * lane, w - 14),
        ty = dst.y + h
      lx = tx
      ly = src.y + h * 0.47 + drop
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
      // Cancel and Save often return to the same screen. Separate their wires
      // slightly and keep each label clear of the previous one on the line.
      const lane = laneOf.get(laneKey(p)) ?? 0
      const ty = dst.y + h
      const tx =
        dst.x + laneWidth * lane + w * (back ? (src.x - dst.x > dx || src.alternate ? 0.42 : 0.68) : 0.38)
      ly = src.y + h + 40 + (src.alternate ? 16 : back && src.x - dst.x > dx ? 42 : 0) + laneWidth * lane
      lx = src.x + (back ? -gap / 2 : w + gap / 2)
      if (!back) lx = (sx + tx) / 2
      lx += (gap - 4) * lane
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
    // Every path ends in a straight run. The largest arrow is 28px, its tip 10/12 along.
    const [fx, fy, tx, ty] = segments(path).at(-1)!
    const part = Math.min(1, 23 / (Math.hypot(tx - fx, ty - fy) || 1))
    const end = `M ${tx - (tx - fx) * part} ${ty - (ty - fy) * part} L ${tx} ${ty}`
    const hang = hangs(p) ? dst.x - 36 : undefined
    lines.push({ edge, path, end, sx, sy, lx, ly, hang, src, dst, kind: p.kind })
  }
  const shown = returns ? lines : lines.filter((line) => line.kind !== 'return')
  // Hidden returns count as obstacles too. Toggling them moves nothing.
  const drawn = data.notes ? lines.map((line) => segments(line.path)) : []
  const wires = drawn.flat()
  const dots = drawn.flatMap((route) => [
    { x: route[0][0], y: route[0][1] },
    { x: route.at(-1)![2], y: route.at(-1)![3] },
  ])
  // From where labels stop growing to where the text unfolds, or to the closest look.
  const zooms = [1 / maxLabelScale]
  while (zooms.at(-1)! < (noted ? noteScale(w) : 8)) zooms.push(zooms.at(-1)! * 1.3)
  const badges = (frame: Frame, at = zooms, marks?: Parameters<typeof placeBadges>[4]) =>
    placeBadges({ frame, w, h, ratio: scale, boxes: data.notes![frame.id] }, dots, wires, at, marks)
  let lowest = 0
  let short = 0
  if (noted && data.notes) {
    const zoom = noteScale(w)
    // From where the text unfolds to the closest look.
    const close = [zoom]
    while (close.at(-1)! * scale < 4) close.push(close.at(-1)! * 1.15)
    const taken = lines.map(({ lx, ly, edge }) => ({
      left: lx - 48 / zoom,
      right: lx + 48 / zoom,
      top: ly - labelHeight(edge.action) / maxLabelScale / zoom / 2 - 8,
      bottom: ly + labelHeight(edge.action) / maxLabelScale / zoom / 2 + 8,
    }))
    const noting = frames.flatMap((frame) => {
      const texts = graph.nodes[frame.id].notes ?? []
      const boxes = data.notes![frame.id]
      if (!texts.length || !boxes) return []
      const notes = texts.map(({ text }, i) => ({ text, box: boxes[i] }))
      const tall = notes.map(({ text }) => noteHeight(text) / zoom)
      const place = (below = 0, end = Infinity) => {
        // What starts past the end moves down with the next row.
        const lines = wires.filter(([, y1, , y2]) => Math.min(y1, y2) < end)
        const others = end < Infinity ? taken.filter((r) => r.top < end) : taken
        return placeNotes({ frame, w, h, ratio: scale, notes, wires: lines, taken: others, below })
      }
      return [{ frame, tall, place, places: place() }]
    })
    const bottom = ({ tall, places }: Pick<(typeof noting)[number], 'tall' | 'places'>) =>
      Math.max(...places.map(({ index, card }) => (card ? card.y + tall[index] : 0)))
    // Long texts go on below their screen, once all the others have their place. Beside
    // the next screen they would seem to be about that one.
    for (const one of noting) {
      const { frame, tall, place } = one
      if (one.places.every(({ card }) => card)) continue
      const under = frames.filter((f) => f.y > frame.y && Math.abs(f.x - frame.x) < 1.5 * dx)
      const end = Math.min(...under.map((f) => f.y - 24))
      // Neighbors share the gap between them, so one may have to start below the other.
      const row = noting.filter((other) => other.frame.y === frame.y).flatMap((other) => other.tall)
      const all = h + row.reduce((sum, height) => sum + height + 12, 0)
      one.places = place(Math.min(all, end - frame.y - h - 72))
      if (end < Infinity && !one.places.every(({ card }) => card))
        short = Math.max(short, Math.ceil(bottom({ tall, places: place(all, end - 72) }) - end), 24)
    }
    lowest = Math.max(0, ...noting.map(bottom))
    for (const { frame, places } of noting) {
      const badge = badges(frame)
      const beside = badges(frame, close, places)
      frame.notes = places.map((place, i) => {
        const { x, y, at, skip } = beside[i]
        const stays = x === place.px && y === place.py && at === place.at && !skip
        return {
          ...place,
          badge: badge[place.index],
          beside: stays ? beside[i] : { ...beside[i], ...lead(beside[i], place, frame, w, h) },
        }
      })
    }
  }
  return {
    /** Where the first screen of a task starts, and with it the title above. */
    start: pad,
    width,
    height: Math.max(Math.max(...frames.map((f) => f.y + h)) + (returns ? 102 : 48), lowest - 24),
    w,
    h,
    frames,
    lines: shown,
    noteScale: noted ? noteScale(w) : undefined,
    /** How much farther apart the rows have to be for every text to find room. */
    short,
  }
}
