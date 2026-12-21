import { useLayoutEffect, useRef, useState } from 'react'

type Point = { x: number; y: number }
type View = Point & { scale: number }
type Input = Point & { id: number }
const midpoint = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
})
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** The plane has stable geometry. Only the camera moves, so every frame and wire
 * shares one scale. Retain native scrolling for tab focus and accessibility. */
function camera(pane: HTMLElement, world: HTMLElement, change: (ratio: number) => void) {
  const extent = world.parentElement!
  let scale = 1,
    base = 1
  let modelWidth = 0,
    modelHeight = 0,
    padX = 0,
    padY = 0
  // Browsers quantise native scrolling to device pixels. Keep the fractional
  // part in the same transform as the scene so repeat zooms do not amplify it.
  let fraction = { x: 0, y: 0 }
  let lastCenter = { x: 0, y: 0 }
  let frames = new Map<HTMLElement, Point>()
  const view = (): View => ({
    x: pane.scrollLeft - padX + fraction.x,
    y: pane.scrollTop - padY + fraction.y,
    scale,
  })
  const center = () => ({ x: pane.clientWidth / 2, y: pane.clientHeight / 2 })
  // A wider viewport can clamp scrollLeft before ResizeObserver runs. Keep
  // the last view in the old coordinate system until layout has caught up.
  let stable = view()
  function remember() {
    if (pane.clientWidth === padX && pane.clientHeight === padY) stable = view()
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
    extent.style.width = modelWidth * scale + 2 * padX + 'px'
    extent.style.height = modelHeight * scale + 2 * padY + 'px'
    world.style.setProperty('--uf-label-scale', String(Math.min(1 / scale, 1.25)))
    world.dataset.overview = String(scale < 0.62)
    change(scale * base)
  }
  function pan(x: number, y: number) {
    const left = x + padX
    const top = y + padY
    pane.scrollTo(left, top)
    // Do not compensate actual clipping at the limits of the canvas.
    const dx = left - pane.scrollLeft
    const dy = top - pane.scrollTop
    fraction = { x: Math.abs(dx) <= 1 ? dx : 0, y: Math.abs(dy) <= 1 ? dy : 0 }
    world.style.transform = `translate(${padX - fraction.x}px, ${padY - fraction.y}px) scale(${scale})`
    // A zoom changes both transform and scroll offset. Send a single
    // notification after both writes, before the next paint.
    remember()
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
    const wasFit = Math.abs(scale - 1) < 0.0001
    const mid = center()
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
    const reflow = width !== modelWidth || height !== modelHeight || ratio !== base
    modelWidth = width
    modelHeight = height
    base = ratio
    padX = pane.clientWidth
    padY = pane.clientHeight
    draw(first || wasFit ? 1 : (prior.scale * previousBase) / base)
    if (first || (reflow && wasFit)) jump(active)
    else {
      const at = { x: prior.x + lastCenter.x, y: prior.y + lastCenter.y }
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
    lastCenter = mid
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
    fit: (section: HTMLElement) => {
      const fit = Math.min(
        1,
        pane.clientWidth / section.offsetWidth,
        pane.clientHeight / section.offsetHeight,
      )
      draw(Math.max(fit, Math.min(1, 0.06 / base)))
      jump(section)
    },
  }
}

type Camera = ReturnType<typeof camera>
function bindGestures(pane: HTMLElement, camera: Camera, quiet: () => void, fit: () => void) {
  const scope = new AbortController()
  const opt = { capture: true, passive: false, signal: scope.signal }
  const points = new Map<number, Input>()
  let drag: { view: View; start: Point; span: number } | undefined
  let space = false,
    moving = false,
    skipClick = false
  let wheel: View | undefined
  let frame = 0
  const inside = (e: Event) => e.target instanceof Node && pane.contains(e.target)
  const threshold = (e: PointerEvent) => (e.pointerType === 'touch' ? 8 : 5)
  const point = (e: PointerEvent): Input => ({
    ...camera.local({ x: e.clientX, y: e.clientY }),
    id: e.pointerId,
  })
  function base() {
    const [a, b] = points.values()
    drag = a
      ? {
          view: camera.view(),
          start: b ? midpoint(a, b) : a,
          span: b ? Math.max(1, distance(a, b)) : 0,
        }
      : undefined
  }
  function lock() {
    moving = skipClick = true
    pane.dataset.moving = 'true'
    quiet()
    for (const id of points.keys()) {
      if (!pane.hasPointerCapture(id)) pane.setPointerCapture(id)
    }
  }
  function down(e: PointerEvent) {
    if (!inside(e) || (e.button !== 0 && e.button !== 1) || points.size >= 2) return
    if (!points.size) skipClick = false
    points.set(e.pointerId, point(e))
    base()
    if (space) pane.focus({ preventScroll: true })
    if (points.size > 1 || space || e.button === 1) {
      e.preventDefault()
      lock()
    }
  }
  function move(e: PointerEvent) {
    if (!drag || !points.has(e.pointerId)) return
    points.set(e.pointerId, point(e))
    const [a, b] = points.values()
    const to = b ? midpoint(a, b) : a
    if (!moving && distance(drag.start, to) < threshold(e)) return
    if (!moving) lock()
    e.preventDefault()
    e.stopImmediatePropagation()
    camera.move(drag.view, drag.start, to, b ? distance(a, b) / drag.span : 1)
  }
  function up(e: PointerEvent) {
    if (!points.has(e.pointerId)) return
    // Browsers can coalesce an entire quick drag into down and up.
    if (e.type === 'pointerup' && points.size === 1 && drag) {
      const end = point(e)
      if (moving || distance(drag.start, end) >= threshold(e)) {
        moving = skipClick = true
        quiet()
        camera.move(drag.view, drag.start, end, 1)
      }
    }
    points.delete(e.pointerId)
    if (moving) e.preventDefault()
    if (e.type === 'pointercancel') skipClick = true
    if (!points.size) {
      moving = false
      delete pane.dataset.moving
    }
    base()
  }
  function cancel() {
    for (const id of points.keys()) if (pane.hasPointerCapture(id)) pane.releasePointerCapture(id)
    points.clear()
    pinch = undefined
    wheel = undefined
    moving = space = false
    drag = undefined
    delete pane.dataset.moving
    delete pane.dataset.hand
  }
  function click(e: MouseEvent) {
    if (!inside(e) || e.detail === 0 || (!skipClick && !space)) return
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  function key(e: KeyboardEvent) {
    if (pane.closest('[inert]') || e.altKey || e.ctrlKey || e.metaKey) return
    const control = (e.target as Element)?.closest?.('button,input,textarea,select,[contenteditable=true]')
    if (e.code === 'Space') {
      // Preserve button activation for keyboard users. A simultaneous pointer
      // press transfers focus to the pan tool instead.
      if (control) {
        space = control.tagName === 'BUTTON' && pane.closest('.uf-map')?.contains(control) === true
        return
      }
      e.preventDefault()
      space = true
      pane.dataset.hand = 'true'
      return
    }
    if (!inside(e) && !(e.target instanceof Node && pane.closest('.uf-map')?.contains(e.target))) return
    if (e.key === '+' || e.key === '=') camera.zoom(1.25)
    else if (e.key === '-') camera.zoom(0.8)
    else if (e.key === '0') camera.original()
    else if (e.key === '1') fit()
    else return
    quiet()
    e.preventDefault()
  }
  // WebKit trackpads report native gesture scale instead of Ctrl+wheel.
  let pinch: { view: View; at: Point } | undefined
  const gesture = (event: Event) => {
    const e = event as MouseEvent & { scale: number }
    if (!Number.isFinite(e.scale) || e.scale <= 0 || points.size > 1) return
    e.preventDefault()
    const at = camera.local({ x: e.clientX, y: e.clientY })
    if (e.type === 'gesturestart') {
      quiet()
      pinch = { view: camera.view(), at }
    } else if (e.type === 'gestureend') pinch = undefined
    else if (pinch) camera.move(pinch.view, pinch.at, at, e.scale)
  }
  for (const name of ['gesturestart', 'gesturechange', 'gestureend'])
    pane.addEventListener(name, gesture, opt)
  window.addEventListener('keydown', key, opt)
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.code === 'Space') {
        space = false
        delete pane.dataset.hand
      }
    },
    opt,
  )
  window.addEventListener('blur', cancel, { signal: scope.signal })
  window.addEventListener('pointerdown', down, opt)
  window.addEventListener('pointermove', move, opt)
  window.addEventListener('pointerup', up, opt)
  window.addEventListener('pointercancel', up, opt)
  window.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.target === pane) up(e)
    },
    opt,
  )
  window.addEventListener('click', click, opt)
  window.addEventListener('auxclick', click, opt)
  pane.addEventListener('dragstart', (e) => e.preventDefault(), opt)
  pane.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      if (pinch) return
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? pane.clientHeight : 1
      // A fast trackpad may deliver several events with different anchors
      // before one paint. Compose the transforms in event order.
      const at = camera.local({ x: e.clientX, y: e.clientY })
      const factor = Math.exp(-clamp(e.deltaY * unit, -300, 300) * 0.003)
      wheel = camera.project(wheel ?? camera.view(), at, at, factor)
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          if (!wheel) return
          quiet()
          camera.apply(wheel)
          wheel = undefined
        })
    },
    opt,
  )
  return () => {
    cancelAnimationFrame(frame)
    cancel()
    scope.abort()
  }
}

export function useViewport(active: string, quiet: () => void) {
  const scroll = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const cameraRef = useRef<Camera | undefined>(undefined)
  const latest = useRef({ active, quiet })
  latest.current = { active, quiet }
  const [width, setWidth] = useState(0)
  const [ratio, setRatio] = useState(0)
  function activeSection() {
    return world.current?.querySelector<HTMLElement>('[data-task="' + latest.current.active + '"]')
  }
  function fit() {
    const section = activeSection()
    if (section) cameraRef.current?.fit(section)
  }
  useLayoutEffect(() => {
    const pane = scroll.current!,
      canvas = world.current!
    const lens = camera(pane, canvas, setRatio)
    cameraRef.current = lens
    function update() {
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
    const stop = bindGestures(pane, lens, () => latest.current.quiet(), fit)
    return () => {
      stop()
      pane.removeEventListener('scroll', lens.remember)
      observer.disconnect()
      cameraRef.current = undefined
    }
  }, [])
  return {
    scroll,
    world,
    width,
    ratio,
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
