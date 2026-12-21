import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { bindGestures, distance, type Point } from './gestures'

type View = Point & { scale: number }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** The plane has stable geometry. Only the camera moves, so every frame and wire
 * shares one scale. Retain native scrolling for tab focus and accessibility. */
function camera(pane: HTMLElement, world: HTMLElement, change: (ratio: number) => void) {
  const extent = world.parentElement!
  let scale = 1,
    base = 1
  let modelWidth = 0,
    modelHeight = 0
  // The transform carries subpixel offsets. Native scrolling stays available
  // for keyboard focus, but its finite integer range never clips a gesture.
  let translation = { x: 0, y: 0 }
  let lastCenter = { x: 0, y: 0 }
  let frames = new Map<HTMLElement, Point>()
  const view = (): View => ({
    x: pane.scrollLeft - translation.x,
    y: pane.scrollTop - translation.y,
    scale,
  })
  const center = () => ({ x: pane.clientWidth / 2, y: pane.clientHeight / 2 })
  let stable = view()
  let framing: 'initial' | 'fit' | 'manual' = 'initial'
  function remember() {
    // Resizing can clamp scroll offsets before ResizeObserver sees the old view.
    const mid = center()
    if (mid.x !== lastCenter.x || mid.y !== lastCenter.y) return
    const now = view()
    if (now.x !== stable.x || now.y !== stable.y) framing = 'manual'
    stable = now
  }
  function local(pt: Point) {
    const box = pane.getBoundingClientRect()
    return {
      x: ((pt.x - box.left) * pane.clientWidth) / box.width,
      y: ((pt.y - box.top) * pane.clientHeight) / box.height,
    }
  }
  function draw(next: number) {
    scale = next
    const size = String(12 / scale)
    for (const marker of Array.from(world.querySelectorAll('marker'))) {
      marker.setAttribute('markerWidth', size)
      marker.setAttribute('markerHeight', size)
    }
    world.style.setProperty('--uf-label-scale', String(Math.min(1 / scale, 1.25)))
    world.dataset.overview = String(scale < 0.62)
    change(scale * base)
  }
  function pan(x: number, y: number) {
    // Keep one screen of scrollable room on either side. Extend only when
    // needed so even a point in the empty margin can stay under the cursor.
    const w = pane.clientWidth,
      h = pane.clientHeight
    const left = Math.max(w / 2, x + w)
    const top = Math.max(h / 2, y + h)
    extent.style.width = left + Math.max(modelWidth * scale - x + w, 1.5 * w) + 'px'
    extent.style.height = top + Math.max(modelHeight * scale - y + h, 1.5 * h) + 'px'
    pane.scrollTo({ left, top, behavior: 'instant' })
    translation = { x: pane.scrollLeft - x, y: pane.scrollTop - y }
    world.style.transform = `translate(${translation.x}px, ${translation.y}px) scale(${scale})`
    stable = view()
    framing = 'manual'
    pane.dispatchEvent(new Event('uf-viewchange'))
  }
  function project(start: View, at: Point, to: Point, multiple: number): View {
    const value = clamp(start.scale * multiple, Math.min(1, 0.06 / base), Math.max(1, 4 / base))
    const k = value / start.scale
    return { scale: value, x: (start.x + at.x) * k - to.x, y: (start.y + at.y) * k - to.y }
  }
  function apply(next: View) {
    if (next.scale !== scale) draw(next.scale)
    pan(next.x, next.y)
  }
  function move(start: View, at: Point, to: Point, multiple: number) {
    apply(project(start, at, to, multiple))
  }
  function zoom(multiple: number, at = center()) {
    move(view(), at, at, multiple)
  }
  function jump(section: HTMLElement, frame?: HTMLElement | null) {
    const el = frame || section
    const box = el.getBoundingClientRect(),
      origin = world.getBoundingClientRect()
    const k = (world.offsetWidth * scale) / origin.width
    pan(
      (box.left - origin.left + box.width / 2) * k - center().x,
      (box.top - origin.top) * k + (frame ? (box.height * k) / 2 - center().y : 0),
    )
  }
  // 100% is an explicit request to see a screen. Zooming into a gap can
  // otherwise leave the whole viewport blank, even on the first visit.
  function original() {
    const box = pane.getBoundingClientRect()
    const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    let target: HTMLElement | undefined
    let nearest = Infinity
    for (const el of Array.from(world.querySelectorAll<HTMLElement>('[data-step]'))) {
      const r = el.getBoundingClientRect()
      const inside = r.left <= at.x && r.right >= at.x && r.top <= at.y && r.bottom >= at.y
      const visible = r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom
      const score = inside
        ? -2
        : visible && el.dataset.picked === 'true'
          ? -1
          : distance(at, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
      if (score < nearest) {
        target = el
        nearest = score
      }
    }
    if (!target) return
    draw(1 / base)
    jump(target, target)
  }
  function layout(ratio: number, active: HTMLElement) {
    const prior = stable
    const first = !frames.size
    const previousBase = base
    const before = frames
    const mode = framing
    const mid = center()
    const oldCenter = lastCenter
    const worldBox = world.getBoundingClientRect()
    const unit = worldBox.width / world.offsetWidth
    frames = new Map()
    // Sample once per layout, never on a wheel or drag. React keeps each
    // frame's identity even when the columns collapse to a vertical stack.
    for (const el of Array.from(world.querySelectorAll<HTMLElement>('[data-step]'))) {
      const r = el.getBoundingClientRect()
      frames.set(el, {
        x: (r.left - worldBox.left + r.width / 2) / unit,
        y: (r.top - worldBox.top + r.height / 2) / unit,
      })
    }
    const width = Math.max(world.offsetWidth, world.scrollWidth)
    const height = world.offsetHeight
    modelWidth = width
    modelHeight = height
    base = ratio
    lastCenter = mid
    if (mode === 'fit') return fit(active)
    if (first || mode === 'initial') {
      draw(1)
      jump(active)
      framing = 'initial'
    } else {
      draw((prior.scale * previousBase) / base)
      const at = { x: prior.x + oldCenter.x, y: prior.y + oldCenter.y }
      let next = at
      let nearest = Infinity
      for (const [el, old] of before) {
        const dest = frames.get(el)
        if (!dest) continue
        const dx = at.x - old.x * prior.scale
        const dy = at.y - old.y * prior.scale
        const d = Math.hypot(dx, dy)
        if (d >= nearest) continue
        nearest = d
        next = { x: dest.x * scale + dx, y: dest.y * scale + dy }
      }
      pan(next.x - mid.x, next.y - mid.y)
    }
  }
  function fit(section: HTMLElement) {
    const value = Math.min(
      1,
      pane.clientWidth / section.offsetWidth,
      pane.clientHeight / section.offsetHeight,
    )
    draw(Math.max(value, Math.min(1, 0.06 / base)))
    jump(section)
    framing = 'fit'
  }
  return {
    layout,
    remember,
    project,
    apply,
    view,
    local,
    move,
    zoom,
    jump,
    original,
    fit,
  }
}

export type Camera = ReturnType<typeof camera>

export function useViewport(active: string, quiet: () => void) {
  const scroll = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const cameraRef = useRef<Camera | undefined>(undefined)
  const latest = useRef({ active, quiet })
  latest.current = { active, quiet }
  const [width, setWidth] = useState(0)
  const ratio = useRef(0)
  const zoomBar = useRef<((value: number) => void) | null>(null)
  // A zoom changes only these three controls and scene projection. Keep
  // the graph, hit targets and the running prototype mounted between paints.
  function setRatio(value: number) {
    ratio.current = value
    zoomBar.current?.(value)
  }
  const activeSection = useCallback(() => {
    return world.current?.querySelector<HTMLElement>('[data-task="' + latest.current.active + '"]')
  }, [])
  const fit = useCallback(() => {
    const section = activeSection()
    if (section) cameraRef.current?.fit(section)
  }, [activeSection])
  useLayoutEffect(() => {
    const pane = scroll.current!,
      canvas = world.current!
    const lens = camera(pane, canvas, setRatio)
    cameraRef.current = lens
    const gestures = bindGestures(pane, lens, () => latest.current.quiet(), fit)
    function update() {
      gestures.interrupt()
      setWidth(pane.clientWidth)
      const img = canvas.querySelector('img')
      const section = activeSection()
      if (img && section && canvas.offsetWidth === pane.clientWidth)
        lens.layout(Number(canvas.dataset.base), section)
    }
    const observer = new ResizeObserver(update)
    pane.addEventListener('scroll', lens.remember)
    observer.observe(pane)
    observer.observe(canvas)
    update()
    return () => {
      gestures.dispose()
      pane.removeEventListener('scroll', lens.remember)
      observer.disconnect()
      cameraRef.current = undefined
    }
  }, [activeSection, fit])
  return {
    scroll,
    world,
    width,
    ratio,
    zoomBar,
    fit,
    zoom: (factor: number) => cameraRef.current?.zoom(factor),
    original: () => cameraRef.current?.original(),
    jump: (section: HTMLElement, frame?: HTMLElement | null) => {
      const lens = cameraRef.current
      if (!lens) return
      if (!frame && lens.view().scale > 1.6) lens.fit(section)
      else lens.jump(section, frame)
    },
  }
}
