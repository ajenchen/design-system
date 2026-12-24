import {
  LAYER_PAGE_SIZE as pageSize,
  type InspectPayload,
  type Layer,
  type LayerCommand,
  type LayerContext,
} from '../ds-devmode/constants.js'
import { sameBox } from '../ds-devmode/utils/dom-geometry.js'
import { comparison, spacing } from '../ds-devmode/utils/spacing.js'
import type { Point } from './inspect'
import type { Box, MapData } from './scene'

type Rect = InspectPayload['rect']

type Frame = {
  v: number
  id: string
  story: string
  width: number
  height: number
  hits: number[][]
  nodes: { host: number; parent?: number; spec: InspectPayload }[]
}

// Optional acceleration only. The browser verifies the bytes against the
// capture manifest before we decompress them. A mix of deployments, old
// manifests and missing browser features all fall back to live inspection.
async function load(story: string, id: string, data: MapData, hash: string, signal: AbortSignal) {
  const digest = hash.match(/../g)!.map((pair) => parseInt(pair, 16))
  const url = './ui-flow/' + story + '/' + id + '.spec.bin?v=' + hash
  const response = await fetch(url, { signal, integrity: 'sha256-' + btoa(String.fromCharCode(...digest)) })
  if (!response.ok || !response.body) return
  const json = response.body.pipeThrough(new DecompressionStream('gzip'))
  const frame: Frame = await new Response(json).json()
  if (
    frame.v === 1 &&
    frame.id === id &&
    frame.story === story &&
    frame.width === data.width &&
    frame.height === data.height &&
    Array.isArray(frame.hits) &&
    Array.isArray(frame.nodes)
  )
    return frame
}

// Cache at most the current and previous frame for this mounted flow.
// Hover and click share the same request. No speculative prototype replay.
type FrameRequest = { task: ReturnType<typeof load>; cancel: AbortController }
const cache = new WeakMap<MapData, Map<string, FrameRequest>>()
export function recordedFrame(story: string, id: string, data: MapData) {
  const hash = data.specs?.[id]
  if (!hash || !/^[a-f0-9]{64}$/.test(hash) || typeof DecompressionStream === 'undefined') return
  const recent = cache.get(data) ?? new Map<string, FrameRequest>()
  cache.set(data, recent)
  let request = recent.get(id)
  if (!request) {
    const cancel = new AbortController()
    const task = load(story, id, data, hash, cancel.signal).catch(() => undefined)
    request = { cancel, task }
    task.then((frame) => {
      if (!frame && recent.get(id) === request) recent.delete(id)
    })
  }
  recent.delete(id)
  recent.set(id, request)
  if (recent.size > 2) {
    const oldest = recent.keys().next().value!
    recent.get(oldest)?.cancel.abort()
    recent.delete(oldest)
  }
  return request.task
}

function hitAt(frame: Frame, point: Pick<Point, 'x' | 'y'>) {
  const x = point.x * frame.width
  const y = point.y * frame.height
  return frame.hits.find(([l, t, r, b]) => l <= x && x < r && t <= y && y < b)
}

// Enter has no pointer. A sparse screen may have nothing at its center, so
// start from the closest layer instead of answering with an empty selection.
function closest(frame: Frame, point: Point) {
  const x = point.x * frame.width
  const y = point.y * frame.height
  let best: number[] | undefined
  let least = Infinity
  for (const hit of frame.hits) {
    const [l, t, r, b] = hit
    const far = Math.hypot(Math.max(l - x, x - r, 0), Math.max(t - y, y - b, 0))
    if (far < least) {
      least = far
      best = hit
    }
  }
  return best
}

// Several nested layers can share one box. Prefer the one a click would select.
function named(frame: Frame, point: Point, box: Box) {
  const hit = hitAt(frame, point)
  const host = hit && frame.nodes[hit[4]]?.host
  let match: InspectPayload | undefined
  for (const [i, { spec }] of frame.nodes.entries())
    if (spec.recorded && sameBox(spec.rect, box) && (!match || i === host)) match = spec
  return match
}

export function recordedPick(frame: Frame, point: Point) {
  if (point.box) return named(frame, point, point.box)
  const hit = hitAt(frame, point) ?? (point.nearest ? closest(frame, point) : undefined)
  if (!hit) return
  const leaf = frame.nodes[hit[4]]
  const previous = point.repeatFrom && hitAt(frame, point.repeatFrom)
  const deep = point.deep || (previous && frame.nodes[previous[4]]?.host === leaf?.host)
  if (point.deep && leaf?.spec.tag === 'svg') return
  const spec = (deep ? leaf : frame.nodes[leaf?.host])?.spec
  if (spec?.recorded && spec.rect.width > 0 && spec.rect.height > 0) return spec
}

function contains(frame: Frame, ancestor: number, child: number) {
  // Legacy captures only know the nearest control.
  if (frame.nodes[child]?.host === ancestor) return true
  for (let i = 0; i < frame.nodes.length; i++) {
    const next = frame.nodes[child]?.parent
    if (next === undefined) return false
    if (next === ancestor) return true
    child = next
  }
  return false
}

export function recordedPeer(frame: Frame, spec: InspectPayload, point: Point) {
  const hit = hitAt(frame, point)
  if (!hit) return
  const selected = frame.nodes.findIndex((n) => n.spec === spec)
  let peer = point.deep ? hit[4] : frame.nodes[hit[4]]?.host
  if (selected < 0 || selected === peer) return
  // As in live picking, a label inside a control can compare with its icon.
  if (contains(frame, peer, selected)) peer = hit[4]
  if (selected === peer || contains(frame, selected, peer) || contains(frame, peer, selected)) return
  const other = frame.nodes[peer]?.spec
  if (other?.recorded && other.rect.width > 0 && other.rect.height > 0) return other
}

export function recordedSpacing(frame: Frame, spec: InspectPayload, compare?: InspectPayload) {
  if (spec.guides || compare) {
    // Comparing two rectangles doesn't require rebuilding the neighborhood.
    const guides = compare ? spacing(spec.rect, null, [], compare.rect) : spec.guides!
    return { ...spec, guides, siblingDistance: comparison(guides, compare?.rect), compareRect: compare?.rect }
  }
  // Legacy captures only recorded the immediate parent box.
  const parent = spec.parentRect
  const peers = frame.nodes
    .filter(({ spec: other }) => {
      const p = other.parentRect
      return (
        other !== spec &&
        parent &&
        p &&
        p.x === parent.x &&
        p.y === parent.y &&
        p.width === parent.width &&
        p.height === parent.height
      )
    })
    .map((n) => n.spec.rect)
  return { ...spec, guides: spacing(spec.rect, parent, peers), siblingDistance: null, compareRect: undefined }
}

// Reserve disjoint keys for each pick. An old panel event must not select
// a layer in a different image or in the live inspector (positive keys).
let nextKey = -1
export function createRecordedLayers(frame: Frame, initial: InspectPayload) {
  const { nodes } = frame
  const base = nextKey
  nextKey -= nodes.length
  const key = (i: number) => base - i
  const children = new Map<number, number[]>()
  const parents = nodes.map(({ parent, host }, i) => {
    // Early recordings stored only a leaf and its nearest control.
    const up = parent ?? host
    if (up === i || !nodes[up]) return
    const list = children.get(up) ?? []
    list.push(i)
    children.set(up, list)
    return up
  })
  let current = nodes.findIndex((node) => node.spec === initial)
  let entry = nodes[current].host
  let preview: number | undefined
  let page = 0
  let labelsHidden = false
  const targets = new Map<number, number>()
  const describe = (i: number): Layer => {
    const {
      tag,
      rect: { width, height },
      recorded,
      component,
      within,
      unsure,
      icon,
    } = nodes[i].spec
    targets.set(key(i), i)
    return { key: key(i), tag, name: recorded || tag, component, within, unsure, icon, box: width || height ? { width, height } : null }
  }
  function adjacent(direction: string) {
    const parent = parents[current]
    if (direction === 'ArrowUp') return parent
    if (direction === 'ArrowDown') return children.get(current)?.[0]
    if (parent === undefined || (direction !== 'ArrowLeft' && direction !== 'ArrowRight')) return
    const peers = children.get(parent)!
    return peers[peers.indexOf(current) + (direction === 'ArrowLeft' ? -1 : 1)]
  }
  function context(): LayerContext {
    targets.clear()
    const path: Layer[] = []
    for (let i: number | undefined = current; i !== undefined && !targets.has(key(i)); i = parents[i]) {
      path.push(describe(i))
    }
    path.reverse()
    if (!targets.has(key(entry))) entry = current
    const parts = children.get(current) ?? []
    const end = (page + 1) * pageSize
    const peers: Layer[] = []
    if (!parts.length) {
      for (const direction of ['ArrowLeft', 'ArrowRight']) {
        const i = adjacent(direction)
        if (i !== undefined) peers.push(describe(i))
      }
    }
    return {
      path,
      children: parts.slice(page * pageSize, end).map(describe),
      peers,
      page,
      more: parts.length > end,
    }
  }
  let layers = context()
  function command(c: LayerCommand): boolean {
    if (c.owner !== key(current)) return false
    let next: number | undefined
    if (c.action === 'preview') {
      next = c.key === null ? undefined : targets.get(c.key)
      if ((c.key !== null && next === undefined) || next === preview || next === current) return false
      preview = next
      return true
    }
    if (c.action === 'page') {
      if (!(c.page === page + 1 && layers.more) && !(c.page === page - 1 && page > 0)) return false
      page = c.page
    } else {
      if (c.action === 'select' && c.key !== null) next = targets.get(c.key)
      if (c.action === 'navigate') next = adjacent(c.key)
      if (c.action === 'back' && current !== entry) next = parents[current]
      if (next === undefined || next === current) return false
      current = next
      page = 0
    }
    preview = undefined
    layers = context()
    return true
  }
  return {
    get owner() {
      return key(current)
    },
    get spec() {
      return nodes[current].spec
    },
    get preview() {
      return preview === undefined ? undefined : nodes[preview].spec
    },
    point(initialPoint: Point): Point & { ancestor?: { tag: string; rect: Rect; index: number; count: number } } {
      const spec = nodes[current].spec
      if (spec === initial && !initialPoint.nearest) return initialPoint
      // The center of a clipped control may be outside the viewport or
      // obscured by an unrelated overlay. Use a visible pixel of our own,
      // or of a descendant if the wrapper has no exposed surface.
      let best: number[] | undefined
      for (const own of [true, false]) {
        for (const hit of frame.hits) {
          if (own ? hit[4] !== current : !contains(frame, current, hit[4])) continue
          if (!best || hit[2] - hit[0] > best[2] - best[0]) best = hit
        }
        if (best) break
      }
      const same: number[] = []
      for (let i: number | undefined = best?.[4] ?? current; i !== undefined; i = parents[i]) {
        const { tag, rect } = nodes[i].spec
        if (tag === spec.tag && sameBox(rect, spec.rect)) same.unshift(i)
      }
      const ancestor = { tag: spec.tag, rect: spec.rect, index: same.indexOf(current), count: same.length }
      if (!best) return { ...initialPoint, deep: true, ancestor }
      const [l, t, r, b] = best
      return { x: (l + r) / (2 * frame.width), y: (t + b) / (2 * frame.height), deep: true, ancestor }
    },
    payload(peer?: InspectPayload): InspectPayload {
      const spec = nodes[current].spec
      // Only siblings get a comparison. A parent/child hover previews
      // its outline without inventing a gap between overlapping boxes.
      if (preview !== undefined && parents[preview] === parents[current]) peer = nodes[preview].spec
      const result = { ...recordedSpacing(frame, spec, peer), layers, labelsHidden }
      if (!layers.path.at(-1)?.box) {
        result.contentRect = undefined
        result.parentRect = result.distancesToParent = null
        result.guides = []
        result.compareRect = undefined
        result.siblingDistance = null
      }
      return result
    },
    command,
    toggleLabels() {
      labelsHidden = !labelsHidden
    },
  }
}
