import type { InspectPayload } from '../ds-devmode/constants'
import { comparison, spacing } from '../ds-devmode/utils/spacing'
import type { Point } from './inspect'
import type { MapData } from './scene'

type Frame = {
  v: number
  id: string
  story: string
  width: number
  height: number
  hits: number[][]
  nodes: { host: number; spec: InspectPayload }[]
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

export function recordedPick(frame: Frame, point: Point) {
  const x = point.x * frame.width
  const y = point.y * frame.height
  const hit = frame.hits.find(([l, t, r, b]) => l <= x && x < r && t <= y && y < b)
  if (!hit) return
  const leaf = frame.nodes[hit[4]]
  if (point.deep && leaf?.spec.tag === 'svg') return
  const spec = (point.deep ? leaf : frame.nodes[leaf?.host])?.spec
  if (spec?.recorded && spec.rect.width > 0 && spec.rect.height > 0) return spec
}

// Captures predating numeric guides have only the enclosing rectangles.
function legacyGuides(frame: Frame, spec: InspectPayload) {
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
  return spacing(spec.rect, parent, peers)
}

export function recordedSpacing(frame: Frame, spec: InspectPayload, hover?: Point) {
  const compare = hover && recordedPick(frame, hover)
  const pair = compare && spacing(spec.rect, null, [], compare.rect)
  const guides = pair?.length ? pair : (spec.guides ?? legacyGuides(frame, spec))
  const siblingDistance = comparison(guides)
  return { ...spec, guides, siblingDistance, compareRect: siblingDistance ? compare?.rect : undefined }
}
