import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { bindGestures, distance, type Point } from './gestures'
import { maxLabelScale } from './scene'

export type View = Point & { scale: number }
type Bounds = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>
/** For what keeps its size while the plane grows. `left` and `top` snap to whole
 * plane pixels first, which is far off the wire once the plane is enlarged. */
export const pinned = (x: number, y: number) => ({ '--x': x + 'px', '--y': y + 'px' }) as CSSProperties
const arrowSize = 12
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// Sample the fixed scene in the layout read phase. A journey can extend
// across dozens of screens. Its bounds alone tell us very little at 400%.
function controls(world: HTMLElement, origin: DOMRect, unit: number) {
  function bounds(el: Element, dx = 0, dy = 0) {
    const r = el.getBoundingClientRect()
    return {
      left: (r.left - origin.left) / unit - dx,
      right: (r.right - origin.left) / unit + dx,
      top: (r.top - origin.top) / unit - dy,
      bottom: (r.bottom - origin.top) / unit + dy,
    }
  }
  const labels = Array.from(
    world.querySelectorAll<HTMLElement>('.uf-summary, .uf-frame h3, .uf-dot, .uf-action, .uf-pin, .uf-card'),
    (el) => {
      // Cover both the old and new scale about any label origin, including
      // titles that extend beyond the frame. No style reads during motion.
      const area = bounds(el, el.scrollWidth * maxLabelScale, el.scrollHeight * maxLabelScale)
      if (el.matches('.uf-summary')) {
        // The caption's box spans the whole track, but it grows from its left
        // edge and only its text paints. Otherwise a caption dozens of screens
        // away always counts as approaching and is repainted on every zoom.
        const parts = Array.from(el.children as HTMLCollectionOf<HTMLElement>)
        const text = Math.max(0, ...parts.map((part) => part.offsetLeft + part.offsetWidth - el.offsetLeft))
        area.left = bounds(el).left
        area.right = area.left + text * maxLabelScale
      }
      return { el, area, card: el.matches('.uf-card'), ratio: Number(el.style.scale) }
    },
  )
  const arrows = Array.from(world.querySelectorAll('marker'), (el) => ({
    el,
    size: Number(el.getAttribute('markerWidth')),
    // One marker may be shared by several wires in the same SVG.
    paths: Array.from(
      el.ownerSVGElement!.querySelectorAll('[marker-end="url(#' + CSS.escape(el.id) + ')"]'),
      (path) => bounds(path),
    ),
  }))
  // Magnifying is for reading the screens. Lines keep their width instead of
  // growing over the text. From afar they shrink with the plane.
  const lines = Array.from(world.querySelectorAll<SVGElement>('.uf-wires > g, .uf-note > svg'), (el) => ({
    el,
    area: bounds(el),
    pen: Number(el.style.getPropertyValue('--uf-pen')) || 1,
  }))
  return { labels, arrows, lines }
}

/** The plane has stable geometry. Only the camera moves, so every frame and wire
 * shares one scale. Retain native scrolling for tab focus and accessibility. */
function camera(
  pane: HTMLElement,
  world: HTMLElement,
  change: (ratio: number, minimum: number) => void,
  busy: () => boolean,
) {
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
  let items: ReturnType<typeof controls> | undefined
  const noteScale = () => Number(world.dataset.noteScale) || Infinity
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
  // Decode a full-size image only when a settled view needs that resolution.
  // During a gesture the entire plane keeps its existing texture.
  function sharpen() {
    if (endFrame || scale * base * window.devicePixelRatio <= 1 / 3) return
    for (const [el, point] of frames) {
      if (
        Math.abs(point.x * scale - stable.x - lastCenter.x) > lastCenter.x + (el.offsetWidth * scale) / 2 ||
        Math.abs(point.y * scale - stable.y - lastCenter.y) > lastCenter.y + (el.offsetHeight * scale) / 2
      )
        continue
      const img = el.querySelector<HTMLImageElement>('img[data-full]')
      const src = img?.dataset.full
      if (img && src && img.getAttribute('src')?.includes('.thumb.webp') && !img.dataset.failedFull) {
        img.fetchPriority = 'auto'
        img.src = src
      }
    }
  }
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
  function localizer() {
    const box = pane.getBoundingClientRect()
    const sx = pane.clientWidth / box.width
    const sy = pane.clientHeight / box.height
    return (pt: Point) => ({
      x: (pt.x - box.left) * sx,
      y: (pt.y - box.top) * sy,
    })
  }
  function refreshLabels() {
    // Changing modes can insert controls without resizing the scene.
    // The initial layout already indexes every control.
    if (!frames.size) return
    const origin = world.getBoundingClientRect()
    if (!origin.width) return
    items = controls(world, origin, origin.width / world.offsetWidth)
    decorate()
  }
  function decorate() {
    if (!items) return
    const ratio = Math.min(1 / scale, maxLabelScale)
    const size = Math.min(28, arrowSize / scale)
    const overview = String(scale < 0.62)
    if (world.dataset.overview !== overview) world.dataset.overview = overview
    const notes = scale >= noteScale() - 0.001 ? 'text' : 'number'
    if (world.dataset.notes !== notes) world.dataset.notes = notes
    // Refresh approaching controls before panning them into view, even
    // without another zoom. Settle synchronizes the rest for native focus.
    const near = (r: Bounds, pad = 0) =>
      r.right * scale >= stable.x - 32 - pad &&
      r.left * scale <= stable.x + 2 * lastCenter.x + 32 + pad &&
      r.bottom * scale >= stable.y - 32 - pad &&
      r.top * scale <= stable.y + 2 * lastCenter.y + 32 + pad
    for (const label of items.labels) {
      if (label.ratio === ratio || (endFrame && !near(label.area))) continue
      if (label.card && notes !== 'text') continue
      label.el.style.scale = String(ratio)
      label.ratio = ratio
    }
    const pen = Math.min(1, 1 / scale)
    for (const one of items.lines) {
      // Every change lays the line out again. While moving, wait for a visible
      // difference and skip what nobody can see. Settle makes the width exact.
      if (one.pen === pen) continue
      if (endFrame && (Math.max(one.pen / pen, pen / one.pen) < 1.35 || !near(one.area, 8))) continue
      one.el.style.setProperty('--uf-pen', String(pen))
      one.pen = pen
    }
    for (const arrow of items.arrows) {
      if (arrow.size === size) continue
      const pad = Math.max(arrow.size, size) * scale
      if (endFrame && arrow.paths.length && !arrow.paths.some((path) => near(path, pad))) continue
      arrow.el.setAttribute('markerWidth', String(size))
      arrow.el.setAttribute('markerHeight', String(size))
      arrow.size = size
    }
  }
  const overviewScale = () => Math.min(1, (2 * lastCenter.x) / modelWidth, (2 * lastCenter.y) / modelHeight)
  // A whole flow on a narrow display can be smaller than the usual 6%.
  // Reversing a gesture must still reach the original overview.
  const minimum = () => Math.min(0.06 / base, overviewScale())
  function draw(next: number) {
    scale = next
    change(scale * base, minimum() * base)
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
    const value = clamp(start.scale * multiple, Math.min(start.scale, minimum()), Math.max(1, 4 / base))
    if (value === start.scale && at.x === to.x && at.y === to.y) return start
    const k = value / start.scale
    return { scale: value, x: (start.x + at.x) * k - to.x, y: (start.y + at.y) * k - to.y }
  }
  function apply(next: View, moving = true) {
    // Read the native pan offsets before writing a new percentage to the
    // toolbar. A wheel event may be the first input after a quiet period.
    const changed = next.scale !== scale
    scale = next.scale
    pan(next.x, next.y, moving)
    if (changed) change(scale * base, minimum() * base)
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
    items = controls(world, worldBox, unit)
    // Sample once per layout, never on a wheel or drag. React keeps each
    // frame's identity even when the columns collapse to a vertical stack.
    for (const el of Array.from(world.querySelectorAll<HTMLElement>('[data-step]'))) {
      const r = el.getBoundingClientRect()
      frames.set(el, {
        x: (r.left - worldBox.left + r.width / 2) / unit,
        y: (r.top - worldBox.top + r.height / 2) / unit,
      })
    }
    // Transformed captions add overflow to scrollWidth. That overflow is
    // zoom-dependent and must never feed back into the next fit on resize.
    const width = Number(world.dataset.planeWidth)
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
      all()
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
  function all() {
    const mid = center()
    if (!mid.x || !mid.y || !modelWidth || !modelHeight) return
    const value = overviewScale()
    draw(value)
    pan((modelWidth * value) / 2 - mid.x, (modelHeight * value) / 2 - mid.y)
    framing = 'initial'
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
    all,
    isFitted: () => framing === 'fit',
    isAll: () => framing === 'initial',
    remember,
    refreshLabels,
    sharpen,
    settle,
    cancel,
    project,
    apply,
    view,
    localizer,
    move,
    zoom,
    jump,
    original,
    fit,
  }
}

export type Camera = ReturnType<typeof camera>

export function useViewport(active: string) {
  const scroll = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const cameraRef = useRef<Camera | undefined>(undefined)
  const measureRef = useRef<() => void>(undefined)
  const latest = useRef({ active })
  latest.current = { active }
  const [width, setWidth] = useState(0)
  const ratio = useRef(0)
  const zoomBar = useRef<((value: number, min: boolean) => void) | null>(null)
  const atMin = useRef(true)
  // A zoom changes only these three controls and scene projection. Keep
  // the graph, hit targets and the running prototype mounted between paints.
  function setRatio(value: number, minimum: number) {
    const last = ratio.current
    const wasMin = atMin.current
    atMin.current = value <= minimum + 1e-8
    ratio.current = value
    // The toolbar only shows a rounded
    // percentage and two endpoint states.
    if (
      Math.round(value * 100) !== Math.round(last * 100) ||
      atMin.current !== wasMin ||
      value >= 3.9999 !== last >= 3.9999
    )
      zoomBar.current?.(value, atMin.current)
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
    const gestures = bindGestures(pane, lens, fit)
    let measured = ''
    function update() {
      // An observer always reports once after mounting, with the first paint.
      // On a slow display that can be well after the first wheel. Measuring
      // the same canvas again would end a gesture already in progress.
      const { base: shown, planeWidth } = canvas.dataset
      const size = [pane.clientWidth, pane.clientHeight, canvas.offsetWidth, canvas.offsetHeight, shown, planeWidth]
      if (size.join() === measured) return
      measured = size.join()
      gestures.interrupt()
      setWidth(pane.clientWidth)
      const img = canvas.querySelector('[data-step]')
      const section = activeSection()
      if (img && section && canvas.offsetWidth === pane.clientWidth)
        lens.layout(Number(canvas.dataset.base), section)
    }
    const observer = new ResizeObserver(update)
    const controls = new MutationObserver(lens.refreshLabels)
    controls.observe(canvas, { childList: true, subtree: true })
    pane.addEventListener('scroll', lens.remember)
    pane.addEventListener('uf-viewend', lens.sharpen)
    observer.observe(pane)
    observer.observe(canvas)
    measureRef.current = update
    update()
    return () => {
      measureRef.current = undefined
      gestures.dispose()
      lens.cancel()
      pane.removeEventListener('scroll', lens.remember)
      pane.removeEventListener('uf-viewend', lens.sharpen)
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
    measure: () => measureRef.current?.(),
    all: () => cameraRef.current?.all(),
    isFitted: () => cameraRef.current?.isFitted() ?? false,
    isAll: () => cameraRef.current?.isAll() ?? true,
    fit,
    zoom: (factor: number) => cameraRef.current?.zoom(factor),
    original: () => cameraRef.current?.original(),
    jump: (section: HTMLElement, frame?: HTMLElement | null) => {
      const lens = cameraRef.current
      if (!lens) return
      if (!frame && (lens.isAll() || lens.view().scale < 0.9 || lens.view().scale > 1.6)) lens.fit(section)
      else lens.jump(section, frame)
    },
  }
}
