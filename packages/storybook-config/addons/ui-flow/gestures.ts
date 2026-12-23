import type { Camera, Grip } from './viewport'

export type Point = { x: number; y: number }
type View = ReturnType<Camera['view']>
const midpoint = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
})
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Chromium reports a pinch as 100 * ln(scale), so 0.01 keeps the picture
// exactly under the fingers. A slow machine merges many samples into one, which
// must not turn into a leap. A two-finger scroll streams many whole pixels and
// needs a gentler gain.
const pinchBy = (amount: number) => Math.min(amount * 0.01, 0.14 + amount * 0.003, 0.5)
const slideBy = (amount: number) => Math.min(amount * 0.003, 0.1 + amount * 0.001, 0.4)
// A notch is a notch, whatever the system makes of it. A Mac reports anything
// from 1 to 9 units for it, and falls back to 1 after every pause. Zoomed in
// proportion, one steady turn runs three times as fast one moment and as slow
// the next. Only a wheel finer than a notch counts by its share.
const stepBy = (steps: number) => Math.min(steps * 0.36, 0.22 + steps * 0.03, 0.32)
// A browser that paints 30 times a second reports at once what one with 60
// reports in two. Notches this close together, in milliseconds, count as one.
const oneNotch = 30
// No finger starts with this many pixels at once.
const wholeStep = 30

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
/** How far a key pans, in a fixed step and in shares of the canvas height. */
const panKeys: Record<string, [x: number, y: number, page: number]> = {
  ArrowLeft: [-40, 0, 0],
  ArrowRight: [40, 0, 0],
  ArrowUp: [0, -40, 0],
  ArrowDown: [0, 40, 0],
  PageUp: [0, 0, -0.875],
  PageDown: [0, 0, 0.875],
}
const mapKey = 'uf-map-key'
// With these the browser enlarges the whole page. So does the software of many
// mice when the wheel turns with a key held. Over the canvas they mean the
// canvas. Resetting the page stays with the browser, as the way back.
const pageKeys = (e: KeyboardEvent) =>
  e.type === 'keydown' && (e.metaKey || e.ctrlKey) && !e.altKey && ['+', '=', '-'].includes(e.key)

// An inline replay can own DOM focus (e.g. a dialog's input) even though
// its iframe is outside the tab order. Keep navigation on the visible map
// while zooming, and let Tab leave the embedded dialog's focus trap.
export function forwardMapKey(e: KeyboardEvent) {
  if (!e.isTrusted || e.isComposing) return false
  const page = pageKeys(e)
  if (e.type === 'keyup' ? e.code !== 'Space' : !page && (e.ctrlKey || e.metaKey || e.altKey)) return false
  if (e.key !== 'Tab' && e.code !== 'Space' && !zoomKeys.includes(e.key)) return false
  const host = window.frameElement
  if (!host?.hasAttribute('data-uf-node')) return false
  const stage = host.ownerDocument.defaultView?.frameElement?.closest('.uf-stage[data-expanded=false]')
  const app = stage?.closest('.uf-app[data-inspect=true]')
  const pane = app?.querySelector<HTMLElement>('.uf-scroll')
  if (!pane || (page && !pane.matches(':hover'))) return false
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
  let glide:
    | { at: Point; held?: Grip; zoom: Way; x: Way; y: Way; settle: number; time?: number }
    | undefined
  // The way to a screen the reader asked for by name.
  let trip: { screen: HTMLElement; from: View; time?: number } | undefined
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
    sure = false,
    whole = 0,
    notch = { since: -Infinity, way: 0, steps: 0, by: 0 },
    ctrl = false,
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
    glide = trip = undefined
  }
  function step(dt: number, settle: number) {
    if (!glide) return
    const { at, held, zoom, x, y } = glide
    const from = camera.view()
    const next = camera.project(from, at, at, Math.exp(advance(zoom, dt, settle)), held)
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
  // Show the way instead of cutting to the screen, so the reader still knows
  // where it lies in the flow. Any input takes over from what is on display.
  function travel(screen: HTMLElement) {
    interrupt()
    pane.dataset.quiet = 'true'
    if (reduced.matches) return camera.fill(screen)
    if (!pane.dataset.animating) pane.dispatchEvent(new Event('uf-viewstart'))
    trip = { screen, from: camera.view() }
    frame = requestAnimationFrame(fly)
  }
  function fly(time: number) {
    frame = 0
    if (!trip) return
    const { screen, from } = trip
    const to = camera.closeUp(screen)
    if (!to) return stop()
    trip.time ??= time - 16
    const t = Math.min(1, (time - trip.time) / 320)
    const eased = 1 - (1 - t) ** 3
    // Scale in equal ratios, and move along with it. The two then arrive
    // together, and the destination never leaves on the way.
    const scale = from.scale * (to.scale / from.scale) ** eased
    const span = to.scale - from.scale
    const share = Math.abs(span) < from.scale * 0.001 ? eased : (scale - from.scale) / span
    camera.fill(
      screen,
      t < 1 ? { scale, x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share } : to,
    )
    if (t < 1) frame = requestAnimationFrame(fly)
    else trip = undefined
  }
  function interrupt() {
    // Commit samples that arrived earlier in this frame and the last bit of
    // a finger's movement, never the remaining animation of a wheel.
    if (glide && (glide.time === undefined || glide.settle < 20)) step(0, 0)
    stop()
  }
  const way = (): Way => ({ left: 0, speed: 0 })
  function begin() {
    if (frame) return
    if (!pane.dataset.animating) pane.dispatchEvent(new Event('uf-viewstart'))
    frame = requestAnimationFrame(paint)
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
    const page = pageKeys(e)
    if (pane.closest('[inert]') || e.isComposing || e.altKey) return
    if (page ? !pane.matches(':hover') : e.ctrlKey || e.metaKey) return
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
    const pan = panKeys[e.key]
    if (pan && inside(e) && !e.shiftKey && !e.defaultPrevented) {
      if ((e.target as Element).closest('input,textarea,select,[contenteditable=true]')) return
      e.preventDefault()
      if (trip) stop()
      pane.dataset.quiet = 'true'
      glide ??= { at: { x: 0, y: 0 }, zoom: way(), x: way(), y: way(), settle: 0 }
      glide.settle = reduced.matches ? 0 : 35
      glide.x.left += pan[0]
      glide.y.left += pan[1] + pan[2] * pane.clientHeight
      begin()
      return
    }
    if (!zoomKeys.includes(e.key)) return
    if (!forwarded && !page && !(e.target instanceof Node && pane.closest('.uf-app')?.contains(e.target)))
      return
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
  // The canvas shares the page with a toolbar, a panel and the manager around
  // it. A pinch that starts on one of them would enlarge the page itself, and
  // canvas and tools no longer fit the window. Leave the way back open. With the
  // key really held, the reader asks for larger text there and gets it.
  const owner = host?.id === 'storybook-preview-iframe' ? window.parent : undefined
  const keepPage = (e: Event) => {
    if (e.type === 'wheel') {
      const { ctrlKey, deltaX, deltaY } = e as WheelEvent
      if (!ctrlKey || ctrl || Math.hypot(deltaX, deltaY) >= wholeStep) return
    }
    if (((owner ?? window).visualViewport?.scale ?? 1) < 1.01) e.preventDefault()
  }
  for (const part of owner ? [window, owner] : [window])
    for (const name of ['wheel', 'gesturestart', 'gesturechange']) part.addEventListener(name, keepPage, opt)
  owner?.addEventListener('keydown', (e) => pageKeys(e) && key(e), opt)
  const watch = (e: Event) => {
    ctrl = (e as KeyboardEvent | PointerEvent).ctrlKey
  }
  for (const part of owner ? [window, owner] : [window])
    for (const name of ['keydown', 'keyup', 'pointermove']) part.addEventListener(name, watch, opt)
  // A reload of the preview drops the canvas without unmounting it.
  window.addEventListener('pagehide', (e) => !e.persisted && scope.abort(), { signal: scope.signal })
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
      // Fingers count one or three for every pixel. The steps of a wheel count in units
      // of their own, which differ by mouse, system and browser. One such step
      // tells for the whole turn, however fast it spins. A pinch counts like a
      // wheel too and claims Ctrl, though nobody holds that key.
      const { wheelDelta = 0 } = e as WheelEvent & { wheelDelta?: number }
      const count = Math.abs(wheelDelta)
      const own = [1, 3].every((per) => Math.abs(count - per * Math.abs(e.deltaY || e.deltaX)) > 3)
      sure = (since < Infinity && sure) || (wheelDelta !== 0 && own && (!e.ctrlKey || ctrl))
      // Some wheels count exactly like fingers: 120 for 120 pixels on Linux, 48 for 48
      // once the browser is at 250%, 120 for 40 on a Windows screen at 250%. Nor does
      // the page hear of a held key while the address bar has the focus. But a wheel
      // starts with a whole step, and all that follows are multiples of it. Fingers
      // start small, or soon get there, and never repeat themselves.
      const size = Math.hypot(dx, dy)
      const fits = (a: number, b: number) => Math.abs(a - Math.max(1, Math.round(a / b)) * b) <= 2
      if (size < wholeStep) whole = 0
      else if (since === Infinity) whole = size
      else if (whole) whole = fits(size, whole) || fits(whole, size) ? Math.min(whole, size) : 0
      const notched = sure || whole > 0
      // A busy machine delivers unevenly, so what began as fingers stays fingers.
      const limit = Math.max(direct ? 45 : 25, beat * 1.5)
      direct = !notched && since < Infinity && Math.min(gap, since) <= limit
      // Once the fingers lift, a trackpad keeps sending shrinking samples.
      // Letting go of the key meanwhile must not turn that zoom into a pan.
      // Pressing it always zooms, also in the middle of a pan.
      const coasting = direct && size <= force * 1.2
      const zoom = e.ctrlKey || e.metaKey || (coasting && zooming)
      if (zoom ? !dy : !size) return
      if (trip) stop()
      gap = since
      last = e.timeStamp
      force = size
      zooming = zoom && !e.ctrlKey
      if (points.size) skipClick = true
      // A wheel may arrive before the scroll notification.
      syncOrigin()
      const at = zoom ? wheelPoint(e) : null
      glide ??= { at: at ?? { x: 0, y: 0 }, zoom: way(), x: way(), y: way(), settle: 0 }
      glide.settle = drag || reduced.matches ? 0 : direct ? 8 : notched ? 35 : Math.min(35, since)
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
        const rests = glide.zoom.left && distance(glide.at, at) < 0.01
        glide.at = at
        if (!rests) glide.held = camera.grip(at)
        const amount = Math.abs(dy)
        const sign = -Math.sign(dy)
        let by = e.ctrlKey || !direct ? pinchBy(amount) : slideBy(amount)
        if (notched) {
          if (e.timeStamp - notch.since >= oneNotch || notch.way !== sign)
            notch = { since: e.timeStamp, way: sign, steps: 0, by: 0 }
          notch.steps += sure ? count / 120 : size / whole
          by = stepBy(notch.steps) - notch.by
          notch.by += by
        }
        add(glide.zoom, sign * by)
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
        begin()
      }
    },
    opt,
  )
  return {
    interrupt,
    travel,
    busy: () => !!glide || !!trip || moving || !!pinch,
    dispose() {
      cancel()
      scope.abort()
    },
  }
}
