import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { bindGestures, distance, type Point } from './gestures'

export type View = Point & { scale: number }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** The plane has stable geometry. Only the camera moves, so every frame and wire
 * shares one scale. Retain native scrolling for tab focus and accessibility. */
function camera(pane: HTMLElement, world: HTMLElement, change: (ratio: number) => void, busy: () => boolean) {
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
  let bands: {
    el: HTMLElement
    labels: NodeListOf<HTMLElement>
    top: number
    bottom: number
    markers: NodeListOf<SVGMarkerElement>
    scale: number
  }[] = []
  let endFrame = 0
  let rangeWidth = 0
  let rangeHeight = 0
  const nativeView = (): View => ({
    x: pane.scrollLeft - translation.x,
    y: pane.scrollTop - translation.y,
    scale,
  })
  const center = () => ({ x: pane.clientWidth / 2, y: pane.clientHeight / 2 })
  let stable = nativeView()
  // A script or keyboard focus can scroll before the corresponding event.
  const view = () => (endFrame ? stable : nativeView())
  let framing: 'initial' | 'fit' | 'manual' = 'initial'
  function remember() {
    // Resizing can clamp scroll offsets before ResizeObserver sees the old view.
    const mid = center()
    if (mid.x !== lastCenter.x || mid.y !== lastCenter.y) return
    const now = nativeView()
    if (now.x === stable.x && now.y === stable.y) return
    framing = 'manual'
    stable = now
    decorate()
  }
  function local(pt: Point) {
    const box = pane.getBoundingClientRect()
    return {
      x: ((pt.x - box.left) * pane.clientWidth) / box.width,
      y: ((pt.y - box.top) * pane.clientHeight) / box.height,
    }
  }
  const labels = (el: HTMLElement) =>
    el.querySelectorAll<HTMLElement>('.uf-summary, .uf-frame h3, .uf-dot, .uf-action')
  function refreshLabels() {
    // Showing return paths or leaving inspection inserts new controls
    // without necessarily resizing the journey. Keep the same camera.
    for (const band of bands) {
      band.labels = labels(band.el)
      band.markers = band.el.querySelectorAll('marker')
      band.scale = 0
    }
    decorate()
  }
  // Compensate labels and arrowheads continuously, but only invalidate
  // nearby journeys while moving. No DOM queries on the animation path.
  function decorate() {
    const label = String(Math.min(1 / scale, 1.25))
    const size = String(12 / scale)
    const overview = String(scale < 0.62)
    if (world.dataset.overview !== overview) world.dataset.overview = overview
    for (const band of bands) {
      const near =
        band.bottom * scale >= stable.y - lastCenter.y && band.top * scale <= stable.y + 3 * lastCenter.y
      if (band.scale === scale || (endFrame && !near)) continue
      // Localize the counter-scale. Inheriting it from the whole journey
      // invalidates every thumbnail and SVG descendant for every frame.
      if (band.scale > 0.8 || scale > 0.8 || !band.scale)
        band.labels.forEach((el) => {
          el.style.scale = label
        })
      band.scale = scale
      band.markers.forEach((marker) => {
        marker.setAttribute('markerWidth', size)
        marker.setAttribute('markerHeight', size)
      })
    }
  }
  function draw(next: number) {
    scale = next
    change(scale * base)
  }
  function transform(x: number, y: number, left: number, top: number) {
    translation = { x: left - x, y: top - y }
    world.style.transform = `translate(${translation.x}px, ${translation.y}px) scale(${scale})`
    stable = { x: left - translation.x, y: top - translation.y, scale }
    decorate()
  }
  // Rebase once, atomically. The browser rounds or clamps native offsets,
  // so the compensating transform uses the actual final scroll position.
  function rebase(x: number, y: number) {
    const w = pane.clientWidth,
      h = pane.clientHeight
    const left = Math.max(w / 2, x + w)
    const top = Math.max(h / 2, y + h)
    rangeWidth = left + Math.max(modelWidth * scale - x + w, 1.5 * w)
    rangeHeight = top + Math.max(modelHeight * scale - y + h, 1.5 * h)
    extent.style.width = rangeWidth + 'px'
    extent.style.height = rangeHeight + 'px'
    pane.scrollTo({ left, top, behavior: 'instant' })
    transform(x, y, pane.scrollLeft, pane.scrollTop)
  }
  function unschedule() {
    cancelAnimationFrame(endFrame)
    endFrame = 0
  }
  function cancel() {
    unschedule()
    delete pane.dataset.animating
  }
  function settle() {
    if (!endFrame) return
    unschedule()
    // The native range is only needed to reveal offscreen content on focus.
    // Reuse its padding while the whole plane still fits. Keep the motion
    // styles until after any synchronous scroll reads.
    if (
      translation.x < 0 ||
      translation.y < 0 ||
      translation.x + modelWidth * scale > rangeWidth ||
      translation.y + modelHeight * scale > rangeHeight
    ) {
      rebase(stable.x, stable.y)
    } else {
      decorate()
    }
    delete pane.dataset.animating
    pane.dispatchEvent(new Event('uf-viewend'))
  }
  // Only count time in which the browser could actually deliver input.
  // A long frame can outlast a wall-clock debounce before the next wheel
  // sample even reaches JS. Require several idle paints, not a single gap.
  let lastPaint = 0
  let idle = 0
  function checkEnd() {
    const now = performance.now()
    idle = busy() ? 0 : idle + Math.min(32, now - lastPaint)
    lastPaint = now
    if (idle >= 120) settle()
    else endFrame = requestAnimationFrame(checkEnd)
  }
  function scheduleEnd() {
    idle = 0
    lastPaint = performance.now()
    if (!endFrame) endFrame = requestAnimationFrame(checkEnd)
  }
  function pan(x: number, y: number, moving = false) {
    if (moving) {
      if (scale === stable.scale && x === stable.x && y === stable.y) return
      const left = endFrame ? stable.x + translation.x : pane.scrollLeft
      const top = endFrame ? stable.y + translation.y : pane.scrollTop
      if (!endFrame) pane.dataset.animating = 'true'
      scheduleEnd()
      // Hold native scroll and the extent still. All of a frame's motion
      // lives in a single transform, including subpixel and negative deltas.
      transform(x, y, left, top)
    } else {
      if (endFrame) cancel()
      rebase(x, y)
    }
    framing = 'manual'
    pane.dispatchEvent(new CustomEvent('uf-viewchange', { detail: moving ? stable : null }))
    if (!moving) pane.dispatchEvent(new Event('uf-viewend'))
  }
  function project(start: View, at: Point, to: Point, multiple: number): View {
    const value = clamp(start.scale * multiple, Math.min(start.scale, 1, 0.06 / base), Math.max(1, 4 / base))
    if (value === start.scale && at.x === to.x && at.y === to.y) return start
    const k = value / start.scale
    return { scale: value, x: (start.x + at.x) * k - to.x, y: (start.y + at.y) * k - to.y }
  }
  function apply(next: View, moving = true) {
    if (next.scale !== scale) draw(next.scale)
    pan(next.x, next.y, moving)
  }
  function move(start: View, at: Point, to: Point, multiple: number) {
    apply(project(start, at, to, multiple))
  }
  function zoom(multiple: number, at = center()) {
    move(view(), at, at, multiple)
  }
  function jump(section: HTMLElement, frame?: HTMLElement | null, moving = false) {
    const el = frame || section
    const box = el.getBoundingClientRect(),
      origin = world.getBoundingClientRect()
    const k = (world.offsetWidth * scale) / origin.width
    pan(
      (box.left - origin.left + box.width / 2) * k - center().x,
      (box.top - origin.top) * k + (frame ? (box.height * k) / 2 - center().y : 0),
      moving,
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
        : visible && (el.dataset.picked === 'true' || el.dataset.inspected === 'true')
          ? -1
          : distance(at, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
      if (score < nearest) {
        target = el
        nearest = score
      }
    }
    if (!target) return
    draw(1 / base)
    jump(target, target, true)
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
    bands = Array.from(world.querySelectorAll<HTMLElement>('[data-task]'), (el) => {
      const rect = el.getBoundingClientRect()
      return {
        el,
        labels: labels(el),
        top: (rect.top - worldBox.top) / unit,
        bottom: (rect.bottom - worldBox.top) / unit,
        markers: el.querySelectorAll('marker'),
        scale: 0,
      }
    })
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
    // A resized manager can re-rasterize the entire layer at the old zoom
    // before the new camera settles. Never pin a layer under an outer zoom.
    // Budget for both sides of a reflow, including the backing pixel density.
    const host = window.frameElement
    const rect = host?.getBoundingClientRect()
    const natural = !host || (rect?.width === host.clientWidth && rect.height === host.clientHeight)
    const nextScale = mode === 'manual' ? (prior.scale * previousBase) / ratio : 1
    const resolution = Math.max(1, unit, nextScale) * Math.max(1, window.devicePixelRatio)
    const compact =
      Math.max(width, height) * resolution <= 4096 && width * height * resolution ** 2 <= 4194304
    world.style.willChange = natural && compact ? 'transform' : ''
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
  function fit(section: HTMLElement, moving = false) {
    const value = Math.min(
      1,
      pane.clientWidth / section.offsetWidth,
      pane.clientHeight / section.offsetHeight,
    )
    // A long journey in a short viewport can require less than the
    // manual 6% limit. A subsequent pan must not snap it back to 6%.
    if (!(value > 0)) return
    draw(value)
    jump(section, null, moving)
    framing = 'fit'
  }
  return {
    layout,
    remember,
    refreshLabels,
    settle,
    cancel,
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
    const last = ratio.current
    ratio.current = value
    // The lens needs full precision. The toolbar only shows a rounded
    // percentage and two endpoint states.
    if (
      Math.round(value * 100) !== Math.round(last * 100) ||
      value <= 0.06001 !== last <= 0.06001 ||
      value >= 3.9999 !== last >= 3.9999
    )
      zoomBar.current?.(value)
  }
  const activeSection = useCallback(() => {
    return world.current?.querySelector<HTMLElement>('[data-task="' + latest.current.active + '"]')
  }, [])
  const fit = useCallback(() => {
    const section = activeSection()
    if (section) cameraRef.current?.fit(section, true)
  }, [activeSection])
  useLayoutEffect(() => {
    const pane = scroll.current!,
      canvas = world.current!
    const lens: Camera = camera(pane, canvas, setRatio, () => gestures.busy())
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
    const controls = new MutationObserver(lens.refreshLabels)
    controls.observe(canvas, { childList: true, subtree: true })
    pane.addEventListener('scroll', lens.remember)
    observer.observe(pane)
    observer.observe(canvas)
    update()
    return () => {
      gestures.dispose()
      lens.cancel()
      pane.removeEventListener('scroll', lens.remember)
      observer.disconnect()
      controls.disconnect()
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
