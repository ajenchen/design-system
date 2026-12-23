import type { Camera } from './viewport'

export type Point = { x: number; y: number }
type View = ReturnType<Camera['view']>
const midpoint = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
})
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Chromium reports a pinch as 100 * ln(scale), so 0.01 keeps the picture
// exactly under the fingers. Wheel samples arrive one at a time and use the
// same gain, or a slow notch on macOS (4 px) would barely zoom. A two-finger
// scroll streams many whole pixels and needs a gentler one. A coarse notch
// must not change the scale by 35-146% at once, even with OS acceleration.
function zoomBy(delta: number, gain: number) {
  const amount = Math.abs(delta)
  return -Math.sign(delta) * Math.min(amount * gain, 0.1 + amount * 0.001, 0.4)
}

// How far the view still has to go. Each sample adds to it and every paint
// covers a share, critically damped, so motion neither stops between two
// notches nor overshoots. Speed is kept across samples of any size.
type Way = { left: number; speed: number }
function advance(way: Way, dt: number, settle: number) {
  const { left, speed } = way
  const k = dt / settle
  const pull = speed + left / settle
  const rest = (left + pull * dt) * Math.exp(-k)
  if (!settle || !Number.isFinite(rest) || rest * left <= 0) {
    way.left = way.speed = 0
    return left
  }
  way.left = rest
  way.speed = (speed - pull * k) * Math.exp(-k)
  return left - rest
}

const zoomKeys = ['+', '=', '-', '0', '1']
const mapKey = 'uf-map-key'

// An inline replay can own DOM focus (e.g. a dialog's input) even though
// its iframe is outside the tab order. Keep navigation on the visible map
// while zooming, and let Tab leave the embedded dialog's focus trap.
export function forwardMapKey(e: KeyboardEvent) {
  if (!e.isTrusted || e.isComposing) return false
  if (e.type === 'keyup' ? e.code !== 'Space' : e.ctrlKey || e.metaKey || e.altKey) return false
  if (e.key !== 'Tab' && e.code !== 'Space' && !zoomKeys.includes(e.key)) return false
  const host = window.frameElement
  if (!host?.hasAttribute('data-uf-node')) return false
  const stage = host.ownerDocument.defaultView?.frameElement?.closest('.uf-stage[data-expanded=false]')
  const app = stage?.closest('.uf-app[data-inspect=true]')
  const pane = app?.querySelector<HTMLElement>('.uf-scroll')
  if (!pane) return false
  if (e.key === 'Tab') {
    const next = e.shiftKey ? pane : (app?.querySelector<HTMLElement>('[data-inspected] .uf-open') ?? pane)
    next.focus({ preventScroll: true })
  } else pane.dispatchEvent(new CustomEvent(mapKey, { detail: e }))
  return true
}

export function bindGestures(pane: HTMLElement, camera: Camera, fit: () => void) {
  const scope = new AbortController()
  const opt = { capture: true, passive: false, signal: scope.signal }
  const points = new Map<number, Point>()
  let drag: { start: Point; span: number } | undefined
  let space = false,
    moving = false,
    skipClick = false
  let cursor: Point | undefined
  // Samples inside one frame share one input coordinate system.
  let batch: { local?: ReturnType<Camera['localizer']>; pixel?: Point } = {}
  let frame = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // Everything the wheel, trackpad or pinch asked for that is not painted yet.
  let glide: { at: Point; zoom: Way; x: Way; y: Way; settle: number; time?: number } | undefined
  // The pace of the samples tells the devices apart. Fingers send one for every
  // paint, however slow the machine paints, and are followed almost directly.
  // A wheel sends a few steps a second and needs the time in between filled.
  let last = -Infinity,
    gap = Infinity,
    painted = -Infinity,
    took = 0,
    beat = 0,
    force = 0,
    direct = false,
    zooming = false
  // Storybook's clipped manager can scroll when focus enters the preview.
  // A one-pixel shift before the first wheel tick becomes ten pixels after
  // a 10x zoom. Keep the same screen-space anchor without scrolling the host.
  const host = window.frameElement as HTMLElement | null
  const offsets = new Map<Element, Point>()
  if (host?.id === 'storybook-preview-iframe') {
    for (let el = host.parentElement; el; el = el.parentElement) {
      const css = el.ownerDocument.defaultView!.getComputedStyle(el)
      if (css.overflowX === 'hidden' && css.overflowY === 'hidden')
        offsets.set(el, { x: el.scrollLeft, y: el.scrollTop })
    }
  }
  function syncOrigin() {
    let x = 0,
      y = 0
    for (const [el, prev] of offsets) {
      const left = el.scrollLeft
      const top = el.scrollTop
      x += left - prev.x
      y += top - prev.y
      prev.x = left
      prev.y = top
    }
    if (!host || (!x && !y)) return
    batch = {}
    const r = host.getBoundingClientRect()
    if (!r.width || !r.height) return
    x *= host.clientWidth / r.width
    y *= host.clientHeight / r.height
    const translate = (v: View) => ({ x: v.x - x, y: v.y - y, scale: v.scale })
    const shift = (pt: Point) => ({ x: pt.x + x, y: pt.y + y })
    if (glide) glide.at = shift(glide.at)
    if (cursor) cursor = shift(cursor)
    if (drag) drag.start = shift(drag.start)
    for (const [key, pt] of points) points.set(key, shift(pt))
    // A passive host reflow must not start a gesture or cancel a pending
    // preview. During an actual gesture, keep its projection continuous.
    camera.apply(translate(camera.view()), !!pane.dataset.animating)
  }
  for (const el of offsets.keys())
    el.addEventListener('scroll', syncOrigin, { passive: true, signal: scope.signal })
  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
    batch = {}
    glide = undefined
  }
  function step(dt: number, settle: number) {
    if (!glide) return
    const { at, zoom, x, y } = glide
    const from = camera.view()
    const next = camera.project(from, at, at, Math.exp(advance(zoom, dt, settle)))
    camera.apply({
      scale: next.scale,
      x: next.x + advance(x, dt, settle),
      y: next.y + advance(y, dt, settle),
    })
  }
  function paint(time: number) {
    frame = 0
    batch = {}
    if (!glide) return
    const { zoom, x, y } = glide
    const dt = Math.min(64, time - (glide.time ?? time - 16))
    // One late paint does not turn a wheel into fingers either.
    beat = Math.min(took, time - painted)
    took = time - painted
    painted = glide.time = time
    step(dt, glide.settle)
    if (Math.abs(zoom.left) < 0.0004 && Math.hypot(x.left, y.left) < 0.1) {
      step(0, 0)
      glide = undefined
    } else frame = requestAnimationFrame(paint)
  }
  function interrupt() {
    // Commit samples that arrived earlier in this frame and the last bit of
    // a finger's movement, never the remaining animation of a wheel.
    if (glide && (glide.time === undefined || glide.settle < 20)) step(0, 0)
    stop()
  }
  const inside = (e: Event) => e.target instanceof Node && pane.contains(e.target)
  const threshold = (e: PointerEvent) => (e.pointerType === 'touch' ? 8 : 5)
  const client = (e: MouseEvent) => ({ x: e.clientX, y: e.clientY })
  const point = (e: MouseEvent) => camera.localizer()(client(e))
  function wheelPoint(e: WheelEvent) {
    const local = (batch.local ??= camera.localizer())
    // Chromium truncates WheelEvent coordinates in scaled Storybook iframes.
    // Only refine the very same CSS pixel; a trackpad may move without a pointermove.
    if (cursor && Math.floor(cursor.x) === e.clientX && Math.floor(cursor.y) === e.clientY)
      return local(cursor)
    return local(client(e))
  }
  function base() {
    const [a, b] = points.values()
    drag = a
      ? {
          start: b ? midpoint(a, b) : a,
          span: b ? Math.max(1, distance(a, b)) : 0,
        }
      : undefined
  }
  function lock() {
    moving = skipClick = true
    pane.dataset.moving = pane.dataset.quiet = 'true'
    for (const id of points.keys()) {
      if (!pane.hasPointerCapture(id)) pane.setPointerCapture(id)
    }
  }
  function down(e: PointerEvent) {
    // A press targets what is visible now. Never jump to a queued zoom
    // destination underneath a click (including toolbar actions).
    if (glide) stop()
    else interrupt()
    if (!inside(e)) return
    if ((e.button !== 0 && e.button !== 1) || points.size >= 2) return
    if (!points.size) skipClick = false
    points.set(e.pointerId, point(e))
    base()
    if (space || e.button === 1) pane.focus({ preventScroll: true })
    if (points.size > 1 || space || e.button === 1) {
      e.preventDefault()
      lock()
    }
  }
  function move(e: PointerEvent) {
    cursor = e.pointerType !== 'touch' && inside(e) ? client(e) : undefined
    if (!pane.dataset.animating) delete pane.dataset.quiet
    if (!drag || !points.has(e.pointerId)) return
    interrupt()
    points.set(e.pointerId, point(e))
    const [a, b] = points.values()
    const to = b ? midpoint(a, b) : a
    if (!moving && distance(drag.start, to) < threshold(e)) return
    if (!moving) {
      pane.focus({ preventScroll: true })
      lock()
    }
    e.preventDefault()
    e.stopImmediatePropagation()
    // Incremental deltas keep wheel/key zooms made mid-drag and allow
    // immediate reversal after a pinch reaches the min/max scale.
    camera.move(camera.view(), drag.start, to, b ? distance(a, b) / drag.span : 1)
    base()
  }
  function up(e: PointerEvent) {
    if (!points.has(e.pointerId)) return
    interrupt()
    // Browsers can coalesce an entire quick drag into down and up.
    if (e.type === 'pointerup' && points.size === 1 && drag) {
      const end = point(e)
      if (moving || distance(drag.start, end) >= threshold(e)) {
        moving = skipClick = true
        camera.move(camera.view(), drag.start, end, 1)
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
    cursor = undefined
    stop()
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
  function key(e: KeyboardEvent, forwarded = false) {
    if (pane.closest('[inert]') || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return
    // Tab may focus a previously offscreen node before the idle callback.
    // Restore the native scroll range before the browser reveals it.
    if (e.key === 'Tab') {
      interrupt()
      camera.settle()
      return
    }
    const control =
      !forwarded && (e.target as Element)?.closest?.('button,input,textarea,select,[contenteditable=true]')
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
    if (!zoomKeys.includes(e.key)) return
    if (!forwarded && !(e.target instanceof Node && pane.closest('.uf-app')?.contains(e.target))) return
    interrupt()
    if (e.key === '0') camera.original()
    else if (e.key === '1') fit()
    else
      camera.zoom(
        e.key === '-' ? 0.8 : 1.25,
        cursor && pane.matches(':hover') ? camera.localizer()(cursor) : undefined,
      )
    e.preventDefault()
  }
  // WebKit trackpads report native gesture scale instead of Ctrl+wheel.
  let pinch: { scale: number; at: Point } | undefined
  const gesture = (event: Event) => {
    const e = event as MouseEvent & { scale: number }
    if (e.type === 'gestureend') {
      if (pinch) e.preventDefault()
      pinch = undefined
      return
    }
    if (!Number.isFinite(e.scale) || e.scale <= 0 || points.size > 1) return
    e.preventDefault()
    const at = point(e)
    if (e.type === 'gesturestart') {
      interrupt()
    } else if (pinch) camera.move(camera.view(), pinch.at, at, e.scale / pinch.scale)
    pinch = { scale: e.scale, at }
  }
  for (const name of ['gesturestart', 'gesturechange']) pane.addEventListener(name, gesture, opt)
  window.addEventListener('gestureend', gesture, opt)
  function release(e: KeyboardEvent) {
    if (e.code === 'Space') {
      space = false
      delete pane.dataset.hand
    }
  }
  window.addEventListener('keydown', key, opt)
  window.addEventListener('keyup', release, opt)
  pane.addEventListener(
    mapKey,
    (event) => {
      const e = (event as CustomEvent<KeyboardEvent>).detail
      if (e.type === 'keyup') release(e)
      else key(e, true)
    },
    opt,
  )
  pane.addEventListener(
    'pointerleave',
    (e) => {
      if (e.target === pane) cursor = undefined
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
      e.preventDefault()
      if (pinch || points.size > 1) return
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? pane.clientHeight : 1
      const dx = e.deltaX * unit,
        dy = e.deltaY * unit
      // One late sample does not turn a trackpad into a wheel.
      const since = e.timeStamp - last > 200 ? Infinity : e.timeStamp - last
      // A busy machine delivers unevenly, so what began as fingers stays fingers.
      // Not so for the notches of a wheel, however fast it spins. They count in
      // 120s, whereas a finger counts 3 a pixel. A pinch counts in 120s too.
      const { wheelDelta = 0 } = e as WheelEvent & { wheelDelta?: number }
      const notch =
        !e.ctrlKey && wheelDelta !== 0 && wheelDelta % 120 === 0 && wheelDelta !== -3 * (e.deltaY || e.deltaX)
      const limit = Math.max(direct ? 45 : 25, beat * 1.5)
      direct = !notch && since < Infinity && Math.min(gap, since) <= limit
      // Once the fingers lift, a trackpad keeps sending shrinking samples.
      // Letting go of the key meanwhile must not turn that zoom into a pan.
      // Pressing it always zooms, also in the middle of a pan.
      const size = Math.hypot(dx, dy)
      const coasting = direct && size <= force * 1.2
      const zoom = e.ctrlKey || e.metaKey || (coasting && zooming)
      if (zoom ? !dy : !size) return
      gap = since
      last = e.timeStamp
      force = size
      zooming = zoom && !e.ctrlKey
      if (points.size) skipClick = true
      // A wheel may arrive before the scroll notification.
      syncOrigin()
      const at = zoom ? wheelPoint(e) : null
      const way = (): Way => ({ left: 0, speed: 0 })
      glide ??= { at: at ?? { x: 0, y: 0 }, zoom: way(), x: way(), y: way(), settle: 0 }
      glide.settle = drag || reduced.matches ? 0 : direct ? 8 : Math.min(35, since)
      // Fingers can slide and pinch in turn within one paint. Keep their order.
      if (glide.settle < 20 && (at ? glide.x.left || glide.y.left : glide.zoom.left)) step(0, 0)
      const from = camera.view()
      // Turning a wheel back starts from what is on screen. Fingers must find
      // everything where they left it, so their way back counts in full.
      const add = (one: Way, amount: number) => {
        if (one.left * amount < 0) {
          one.speed = 0
          if (glide!.settle >= 20) one.left = 0
        }
        one.left += amount
      }
      if (at) {
        glide.at = at
        add(glide.zoom, zoomBy(dy, e.ctrlKey || !direct ? 0.01 : 0.003))
        // Never store a way past the limits, or turning back would feel stuck.
        const { scale } = camera.project(from, at, at, Math.exp(glide.zoom.left))
        // At a limit the scale can still differ in its last bit. That is no way.
        const left = Math.log(scale / from.scale)
        glide.zoom.left = Math.abs(left) < 1e-9 ? 0 : left
      } else {
        // Screens sliding by under a resting pointer must not light up.
        pane.dataset.quiet = 'true'
        // The manager scales its preview iframe. Pixel wheel deltas arrive
        // in screen units, whereas pointer positions are already frame local.
        let sx = 1,
          sy = 1
        if (e.deltaMode === 0 && host) {
          if (!batch.pixel) {
            const box = host.getBoundingClientRect()
            batch.pixel = {
              x: box.width ? host.offsetWidth / box.width : 1,
              y: box.height ? host.offsetHeight / box.height : 1,
            }
          }
          sx = batch.pixel.x
          sy = batch.pixel.y
        }
        const sideways = e.shiftKey && !dx
        add(glide.x, (sideways ? dy : dx) * sx)
        add(glide.y, (sideways ? 0 : dy) * sy)
      }
      const still = !glide.zoom.left && !glide.x.left && !glide.y.left
      if (!frame) {
        // A tick against a zoom limit must not hide a subsequent pan
        // in the same frame or discard a prototype that is still loading.
        if (still) return stop()
        if (!pane.dataset.animating) pane.dispatchEvent(new Event('uf-viewstart'))
        frame = requestAnimationFrame(paint)
      }
    },
    opt,
  )
  return {
    interrupt,
    busy: () => !!glide || moving || !!pinch,
    dispose() {
      cancel()
      scope.abort()
    },
  }
}
