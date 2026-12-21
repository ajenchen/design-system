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

function hitAt(frame: Frame, point: Point) {
  const x = point.x * frame.width
  const y = point.y * frame.height
  return frame.hits.find(([l, t, r, b]) => l <= x && x < r && t <= y && y < b)
}

export function recordedPick(frame: Frame, point: Point) {
  const hit = hitAt(frame, point)
  if (!hit) return
  const leaf = frame.nodes[hit[4]]
  if (point.deep && leaf?.spec.tag === 'svg') return
  const spec = (point.deep ? leaf : frame.nodes[leaf?.host])?.spec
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

export function recordedSpacing(frame: Frame, spec: InspectPayload, compare?: InspectPayload) {
  // Overlap is a valid comparison with no guide lines. Only an absent peer
  // should restore the captured guides or reconstruct an older recording.
  const guides = compare ? spacing(spec.rect, null, [], compare.rect) : (spec.guides ?? legacyGuides(frame, spec))
  const siblingDistance = comparison(guides, compare?.rect)
  return { ...spec, guides, siblingDistance, compareRect: siblingDistance ? compare?.rect : undefined }
}
