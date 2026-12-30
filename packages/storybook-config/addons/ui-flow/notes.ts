import { noteBlocks } from '../ds-devmode/utils/note-text.js'
import type { Box } from './scene'

/** An edge of the element, and the screen pixels the number steps back from it. */
export type Badge = { x: number; y: number; at: NotePlace['at']; skip: number }
/** A number stays beside its element. Once there is room, the text sits outside
 * the frame, joined by a leader. */
export type NotePlace = {
  index: number
  side: 'left' | 'right'
  /** A point on the element's edge, and the direction in which the mark leaves it. */
  px: number
  py: number
  at: 'left' | 'right' | 'above' | 'below'
  /** Where the number sits until the text unfolds. */
  badge: Badge
  /** Where it sits while the text is unfolded but out of view. A number needs more
   * room than the mark. Where it has to move, it takes the leader along. */
  beside: Badge & { inside?: string; outside?: string }
  /** Missing when neither side of the frame has room for the text. */
  card?: { x: number; y: number; cy: number; inside: string; outside: string }
}
type Segment = [x1: number, y1: number, x2: number, y2: number]
type Rect = { left: number; right: number; top: number; bottom: number }

// Screen pixels. Cards keep this size and unfold once the gap can hold them.
export const noteWidth = 224
const line = 21
const inset = 10
export function noteHeight(text: string) {
  // Text column: the card less its padding, border and number. Never underestimate.
  const column = noteWidth - 20 - 26
  let height = 14
  for (const { kind, items } of noteBlocks(text)) {
    height += 4
    for (const item of items) {
      const units = Array.from(item.map((part) => part.text).join('')).reduce(
        (sum, c) => sum + (c.codePointAt(0)! > 0x2e7f ? 14 : 8.4),
        0,
      )
      height += Math.ceil(units / (kind === 'p' ? column : column - 16)) * line
    }
  }
  return height
}

/** Flows with notes use one gap everywhere, so columns keep an even rhythm. */
export const noteGap = (w: number) => Math.max(130, Math.round(w * 0.4))
/** The camera scale from which a gap is wide enough for readable text. */
export const noteScale = (w: number) => noteWidth / (noteGap(w) - 2 * inset)

// Routes contain absolute M, V, H, L, C and Q commands only.
export function segments(path: string): Segment[] {
  const out: Segment[] = []
  let x = 0
  let y = 0
  const to = (nx: number, ny: number) => {
    out.push([x, y, nx, ny])
    x = nx
    y = ny
  }
  for (const [, command, rest] of path.matchAll(/([MVHLCQ])([^MVHLCQ]*)/g)) {
    const n = rest.trim().split(/[\s,]+/).map(Number)
    if (command === 'M') [x, y] = n
    else if (command === 'V') to(x, n[0])
    else if (command === 'H') to(n[0], y)
    else if (command === 'L') to(n[0], n[1])
    else {
      const points = [x, y, ...n]
      const cubic = command === 'C'
      for (let i = 1; i <= 12; i++) {
        const t = i / 12
        const u = 1 - t
        const k = cubic ? [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] : [u * u, 2 * u * t, t * t]
        to(
          k.reduce((sum, v, j) => sum + v * points[2 * j], 0),
          k.reduce((sum, v, j) => sum + v * points[2 * j + 1], 0),
        )
      }
    }
  }
  return out
}

function distance(px: number, py: number, [x1, y1, x2, y2]: Segment) {
  const dx = x2 - x1
  const dy = y2 - y1
  const length = dx * dx + dy * dy
  const t = length ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / length)) : 0
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy)
}

// The vertical range a wire takes inside a column, if it enters it at all.
function span([x1, y1, x2, y2]: Segment, left: number, right: number) {
  if (Math.max(x1, x2) <= left || Math.min(x1, x2) >= right) return
  const at = (x: number) => (x1 === x2 ? undefined : y1 + ((x - x1) / (x2 - x1)) * (y2 - y1))
  const inside = (x: number) => x >= left && x <= right
  const ys = [inside(x1) ? y1 : undefined, inside(x2) ? y2 : undefined, at(left), at(right)].filter(
    (y): y is number => y !== undefined && y >= Math.min(y1, y2) - 0.01 && y <= Math.max(y1, y2) + 0.01,
  )
  return ys.length ? { top: Math.min(...ys), bottom: Math.max(...ys) } : undefined
}

const step = 4
/** Ordered cards in one column, each as close to its element as the free room allows. */
function stack(wanted: number[], heights: number[], from: number, until: number, blocked: Rect[]) {
  const slots = Math.floor((until - from) / step) + 1
  let cost = new Array<number>(slots + 1).fill(0)
  const picks: number[][] = []
  for (const [i, height] of heights.entries()) {
    // cost[s]: best sum so far with every earlier card ending above slot s.
    const next = new Array<number>(slots + 1).fill(Infinity)
    const pick = new Array<number>(slots + 1).fill(-1)
    for (let s = 0; s < slots; s++) {
      const top = from + s * step
      const end = Math.ceil((top + height + 6 - from) / step)
      if (s && next[s - 1] < next[s]) {
        next[s] = next[s - 1]
        pick[s] = pick[s - 1]
      }
      if (top + height > until || !Number.isFinite(cost[s])) continue
      if (blocked.some((r) => r.top < top + height && r.bottom > top)) continue
      const sum = cost[s] + Math.abs(top + height / 2 - wanted[i])
      const at = Math.min(slots, end)
      if (sum < next[at]) {
        next[at] = sum
        pick[at] = s
      }
    }
    if (next[slots - 1] < next[slots]) {
      next[slots] = next[slots - 1]
      pick[slots] = pick[slots - 1]
    }
    picks.push(pick)
    cost = next
  }
  if (!Number.isFinite(cost[slots])) return
  const tops: number[] = []
  let s = slots
  for (let i = heights.length - 1; i >= 0; i--) {
    const at = picks[i][s]
    tops.unshift(from + at * step)
    s = at
  }
  return { tops, cost: cost[slots] }
}

/** From above, a line to a lower card would cross the element itself. So would one
 * from the far side to a card at the element's own height. */
function across(
  { at, y }: { at: NotePlace['at']; y: number },
  side: NotePlace['side'],
  cy: number,
  top: number,
  bottom: number,
) {
  if (at === side) return 0
  const crossed = at === 'above' || at === 'below' ? y <= top !== cy < top : cy > top && cy < bottom
  return crossed ? 30 : 0
}

type Mark = Pick<NotePlace, 'px' | 'py' | 'at' | 'side' | 'card'>
type Plot = { frame: { x: number; y: number }; w: number; h: number; ratio: number; boxes: Box[] }
/** Numbers keep their size on screen while everything around them grows, so try
 * each place at every given camera scale and judge it by the worst one. Given the
 * marks they stand in for, they stay there unless something is in the way. */
export function placeBadges(
  { frame, w, h, ratio, boxes }: Plot,
  dots: { x: number; y: number }[],
  wires: Segment[],
  zooms: number[],
  marks?: Mark[],
): Badge[] {
  const halfWidth = 14
  const half = 11
  type Center = (zoom: number) => { x: number; y: number }
  const used: Center[] = []
  const points = marks?.map(({ px, py, at }) => (zoom: number) => ({
    x: px + { left: -6.5, right: 6.5, above: 0, below: 0 }[at] / zoom,
    y: py + { left: 0, right: 0, above: -6.5, below: 6.5 }[at] / zoom,
  }))
  return boxes.map((box, index) => {
    const left = frame.x + box.x * ratio
    const right = Math.min(frame.x + w, left + box.width * ratio)
    const top = frame.y + box.y * ratio
    const bottom = top + box.height * ratio
    const along = (from: number, to: number, room: number) =>
      to - from > (4 * room) / zooms[0]
        ? [(from + to) / 2, from + room / zooms[0], to - room / zooms[0]]
        : [(from + to) / 2]
    const ys = along(top, bottom, half)
    const xs = along(left, right, halfWidth)
    const near = left + right < 2 * frame.x + w ? 'left' : 'right'
    const mark = marks?.[index]
    const edges = [
      ...(mark ? [{ at: mark.at, x: mark.px, y: mark.py }] : []),
      ...ys.map((y) => ({ at: 'left' as const, x: left, y })),
      ...ys.map((y) => ({ at: 'right' as const, x: right, y })),
      ...xs.map((x) => ({ at: 'below' as const, x, y: bottom })),
      ...xs.map((x) => ({ at: 'above' as const, x, y: top })),
    ]
    function cost(center: Center, zoom: number) {
      const px = 1 / zoom
      const { x, y } = center(zoom)
      const meets = (one: { x: number; y: number }, dx: number, dy: number) =>
        Math.abs(one.x - x) < dx * px && Math.abs(one.y - y) < dy * px
      let sum = 0
      if (used.some((one) => meets(one(zoom), 2 * halfWidth - 4, 2 * half - 4))) sum += 200
      if (points?.some((one, i) => i !== index && meets(one(zoom), halfWidth + 4, half + 4))) sum += 60
      // On a route, a number hides where it goes and reads as one of its steps.
      if (dots.some((one) => meets(one, halfWidth + 3, half + 4))) sum += 60
      if (wires.some((wire) => distance(x, y, wire) < 10 * px)) sum += 20
      // Titles sit right above a frame.
      if (y - half * px < frame.y - 4 * px || y + half * px > frame.y + h + 4 * px) sum += 30
      return sum
    }
    let best: { badge: Badge; center: Center; cost: number } | undefined
    // Step back a little for a route, or by a whole number for another note.
    for (const skip of [0, 8, 20])
      for (const edge of edges) {
        const [dx, dy] = {
          left: [-halfWidth - skip, 0],
          right: [halfWidth + skip, 0],
          above: [0, -half - skip],
          below: [0, half + skip],
        }[edge.at]
        const center: Center = (zoom) => ({ x: edge.x + dx / zoom, y: edge.y + dy / zoom })
        const side = edge.at === near ? 0 : edge.at === 'below' ? 5 : edge.at === 'above' ? 6 : 3
        const stays = edge === edges[0] && !skip
        // A number that moves takes its line along.
        const line = mark?.card && !stays ? across(edge, mark.side, mark.card.cy, top, bottom) : 0
        const prefer = skip * 0.4 + line + (!mark ? side : edge === edges[0] ? 0 : 10 + side)
        const sum = prefer + Math.max(...zooms.map((zoom) => cost(center, zoom)))
        if (!best || sum < best.cost) best = { badge: { ...edge, skip }, center, cost: sum }
      }
    used.push(best!.center)
    return best!.badge
  })
}

/** A leader leaves its mark, turns once and runs level to the text. Inside the
 * screen it is drawn for a light picture, outside for the canvas. */
function leader(
  { x, y, turn, cy }: { x: number; y: number; turn: number; cy: number },
  { edge, mouth, over }: { edge: number; mouth: number; over: boolean },
  frame: { y: number },
  h: number,
) {
  const start = `M ${x} ${y} H ${turn} `
  // A line that leaves the screen before it turns belongs to the canvas.
  if (over) return { inside: '', outside: start + `V ${cy} H ${mouth}` }
  // A text above or below the screen takes its line out over that edge.
  const level = Math.max(frame.y, Math.min(frame.y + h, cy))
  if (level !== cy) return { inside: start + `V ${level}`, outside: `M ${turn} ${level} V ${cy} H ${mouth}` }
  return { inside: start + `V ${cy} H ${edge}`, outside: `M ${edge} ${cy} H ${mouth}` }
}

/** The leader of a number that moved away from its mark. */
export function lead(
  { x, y, at, skip }: Badge,
  { side, card }: Pick<NotePlace, 'side' | 'card'>,
  frame: { x: number; y: number },
  w: number,
  h: number,
) {
  if (!card) return {}
  const out = (14 + skip) / noteScale(w)
  const turn = at === 'left' ? x - out : at === 'right' ? x + out : x
  const edge = side === 'left' ? frame.x : frame.x + w
  const over = side === 'left' ? turn < edge : turn > edge
  return leader({ x, y, turn, cy: card.cy }, { edge, mouth: card.x, over }, frame, h)
}

type Input = {
  frame: { x: number; y: number }
  w: number
  h: number
  /** Plane units per captured pixel. */
  ratio: number
  notes: { text: string; box: Box }[]
  wires: Segment[]
  taken: Rect[]
  /** Room for texts below the screen, past what every screen has. */
  below?: number
}

type Placed = Omit<NotePlace, 'badge' | 'beside'>
export function placeNotes({ frame, w, h, ratio, notes, wires, taken, below = 0 }: Input): Placed[] {
  const scale = noteScale(w)
  const width = noteWidth / scale
  // From the element's edge to the center of its mark, once the text unfolds.
  const half = 6.5 / scale
  const items = notes.map(({ text, box }, index) => ({
    index,
    left: frame.x + box.x * ratio,
    right: frame.x + (box.x + box.width) * ratio,
    top: frame.y + box.y * ratio,
    bottom: frame.y + (box.y + box.height) * ratio,
    height: noteHeight(text) / scale,
  }))
  const columns = {
    left: { x: frame.x - inset - width, edge: frame.x, room: [] as Rect[] },
    right: { x: frame.x + w + inset, edge: frame.x + w, room: [] as Rect[] },
  }
  const near = wires.filter(
    ([x1, y1, x2, y2]) =>
      Math.max(x1, x2) > frame.x - 140 - w * 0.4 &&
      Math.min(x1, x2) < frame.x + w * 1.4 + 140 &&
      Math.max(y1, y2) > frame.y - 80 &&
      Math.min(y1, y2) < frame.y + h + 100 + below,
  )
  for (const column of Object.values(columns)) {
    const left = column.x - 4
    const right = column.x + width + 4
    column.room = taken.filter((r) => r.left < right && r.right > left).map((r) => ({ ...r }))
    for (const wire of near) {
      const y = span(wire, left, right)
      if (y) column.room.push({ left, right, top: y.top - 5, bottom: y.bottom + 5 })
    }
  }
  const crowded = (x: number, y: number, lines: Segment[], room: number) =>
    lines.some((one) => distance(x, y, one) < room)
  type Spot = Pick<NotePlace, 'px' | 'py' | 'at'> & { x: number; y: number; cost: number }
  // A route often starts on the very element a note is about. The mark may
  // move along the element's edge, or just below or above it, to keep both readable.
  function spots(item: (typeof items)[number], side: NotePlace['side']) {
    const edge = item[side]
    const out = side === 'left' ? -half : half
    const height = item.bottom - item.top
    const found: Spot[] = []
    const add = (at: Spot['at'], px: number, py: number, cost: number) => {
      const x = at === side ? px + out : px
      const y = at === side ? py : at === 'below' ? py + half : py - half
      if (at === side || (y > frame.y + half && y < frame.y + h - half))
        found.push({ at, px, py, x, y, cost: cost + (crowded(x, y, near, half + 1.5) ? 20 : 0) })
    }
    add(side, edge, item.top + height / 2, 0)
    for (const part of [0.3, 0.7, 0.15, 0.85])
      if (height * Math.min(part, 1 - part) > half) add(side, edge, item.top + height * part, height * Math.abs(part - 0.5) * 0.1)
    // Keep clear of the middle, where a route usually starts.
    const inner = edge - out * Math.min(1.5, (item.right - item.left) / 2 / half)
    add('below', inner, item.bottom, 8)
    add('above', inner, item.top, 9)
    return found.sort((a, b) => a.cost - b.cost)
  }
  const choice = items.map((item) => ({ left: spots(item, 'left'), right: spots(item, 'right') }))
  function attempt(sides: NotePlace['side'][]) {
    const out: Placed[] = []
    let total = 0
    for (const side of ['left', 'right'] as const) {
      const column = columns[side]
      const group = items
        .filter((item) => sides[item.index] === side)
        .map((item) => ({ ...item, spots: choice[item.index][side] }))
        .sort((a, b) => a.spots[0].y - b.spots[0].y || (side === 'left' ? a.left - b.left : b.right - a.right))
      const found = stack(
        group.map((item) => item.spots[0].y),
        group.map((item) => item.height),
        frame.y - 12,
        frame.y + h + 72 + below,
        column.room,
      )
      if (!found) return
      total += found.cost
      const mouth = side === 'left' ? column.x + width : column.x
      const drawn: Segment[] = []
      for (const [i, item] of group.entries()) {
        const top = found.tops[i]
        // Never draw across most of the screen while the near side has room.
        const run = Math.abs(column.edge - item[side]) / w
        total += run * 60 + Math.max(0, run - 0.5) * 400
        const options = item.spots.map(({ cost, ...spot }) => {
          const { x, y } = spot
          // One straight line where the card spans the mark's height. Otherwise
          // leave the card near its first or last line and turn once, at the mark.
          // The height is an estimate. Aim one line higher in a tall card, so the
          // line still meets it when the text takes a line less.
          const level = (8 + line / 2) / scale
          const last = top + item.height - level - (item.height * scale > 16 + 3 * line ? line / scale : 0)
          const straight = y >= top + level / 2 && y <= last + level / 2
          const cy = straight ? y : y < top + level ? top + level : last
          // Beside the frame's own edge the line would pass for part of it. Turn
          // halfway to the card instead.
          const beyond = side === 'left' ? x < column.edge + 3 : x > column.edge - 3
          const turn = spot.at === side && beyond ? (column.edge + mouth) / 2 : x
          const route: Segment[] = [
            [x, y, turn, y],
            [turn, y, turn, cy],
            [turn, cy, mouth, cy],
          ]
          for (const [x1, y1, x2, y2] of route)
            for (let k = 1; k <= 12; k++) {
              const px = x1 + ((x2 - x1) * k) / 12
              const py = y1 + ((y2 - y1) * k) / 12
              if (crowded(px, py, near, 4)) cost += 6
              if (crowded(px, py, drawn, 3)) cost += 10
            }
          cost += across(spot, side, cy, item.top, item.bottom)
          return { ...spot, turn, cy, route, cost }
        })
        const { at, px, py, x, y, turn, cy, route, cost } = options.reduce((a, b) => (b.cost < a.cost ? b : a))
        total += cost
        // The mark itself takes room too, even when its line is straight.
        drawn.push(...route, [x - half, y, x + half, y])
        const over = side === 'left' ? turn < column.edge : turn > column.edge
        out.push({
          index: item.index,
          side,
          at,
          px,
          py,
          card: {
            x: mouth,
            y: top,
            cy,
            ...leader({ x: px, y: py, turn: at === side ? turn : px, cy }, { edge: column.edge, mouth, over }, frame, h),
          },
        })
      }
    }
    return { out, total }
  }
  let best: ReturnType<typeof attempt>
  // Try every combination of sides. Past six notes a screen needs splitting anyway.
  const free = Math.min(items.length, 6)
  for (let mask = 0; mask < 1 << free; mask++) {
    const next = attempt(items.map((_, i) => ((mask >> i) & 1 ? 'right' : 'left')))
    if (next && (!best || next.total < best.total)) best = next
  }
  if (!best)
    return items.map((item) => {
      const side = item.left + item.right < 2 * frame.x + w ? 'left' : 'right'
      return { index: item.index, side, at: side, px: item[side], py: (item.top + item.bottom) / 2 }
    })
  for (const place of best.out) {
    const { card } = place
    const height = items[place.index].height
    const left = place.side === 'left' ? card!.x - width : card!.x
    taken.push({ left, right: left + width, top: card!.y - 6, bottom: card!.y + height + 6 })
  }
  return best.out.sort((a, b) => a.index - b.index)
}
