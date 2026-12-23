import type { Camera } from './viewport'

export type Point = { x: number; y: number }
type View = ReturnType<Camera['view']>
const midpoint = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
})
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Trackpad samples stay proportional. A coarse wheel notch should not make
// the scale jump by 35–146% at once, even with OS scroll acceleration.
function zoomFactor(delta: number) {
  const amount = Math.abs(delta)
  return Math.exp(-Math.sign(delta) * Math.min(amount * 0.003, 0.1 + amount * 0.001, 0.4))
}

// One notch of a wheel is a large step. Browsers divide it by the display
// scale, so a notch reported as 100 at 100% is only 50 at 200% and 33 at 300%.
// A trackpad pinch sends far smaller samples and has to stay under the fingers.
const notch = 32
// Lets a notch start at once, cover most of its step within about 150 ms (at rest
// after about 300 ms), and run into the next one without stopping when the wheel keeps turning.
const settling = 35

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
  let wheel: View | undefined
  // Coalesced wheel samples still have distinct anchors and deltas, but
  // share one input coordinate system until paint or interruption.
  let batch: { local?: ReturnType<Camera['localizer']>; pixel?: Point } = {}
  let frame = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // Only a coarse wheel zoom glides. It keeps its speed when more notches
  // follow, or when turning the wheel nudges the pointer. A change of
  // direction or a direct gesture takes control on the very next paint.
  let glide: { at: Point; scale: number; speed: number; time?: number } | undefined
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
    if (wheel) wheel = translate(wheel)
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
    wheel = glide = undefined
  }
  const arrive = (from: View, to: NonNullable<typeof glide>) =>
    camera.project(from, to.at, to.at, to.scale / from.scale)
  function paint(time: number) {
    frame = 0
    batch = {}
    let next = wheel ?? camera.view()
    wheel = undefined
    if (glide) {
      // A critically damped approach in log space, exact for any frame rate.
      const t = Math.min(64, time - (glide.time ?? time - 16)) / settling
      const gap = Math.log(next.scale / glide.scale)
      const pull = gap + glide.speed
      const left = (gap + pull * t) * Math.exp(-t)
      glide.speed = (glide.speed - pull * t) * Math.exp(-t)
      glide.time = time
      if (reduced.matches || Math.abs(left) < 0.0005) {
        next = arrive(next, glide)
        glide = undefined
      } else {
        next = camera.project(next, glide.at, glide.at, Math.exp(left - gap))
        frame = requestAnimationFrame(paint)
      }
    }
    camera.apply(next)
  }
  function interrupt() {
    // Commit samples that arrived earlier in this frame, never the remaining
    // animation from an old pointer position.
    if (glide && glide.time === undefined) wheel = arrive(wheel ?? camera.view(), glide)
    if (wheel) camera.apply(wheel)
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
    pane.dataset.moving = 'true'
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
      const zoom = e.ctrlKey || e.metaKey
      if (zoom ? !dy : !dx && !dy) return
      if (points.size) skipClick = true
      // A wheel may arrive before the scroll notification.
      syncOrigin()
      const at = zoom ? wheelPoint(e) : null
      // Panning and turning back both start from what is on screen.
      if (glide && (!at || dy * Math.log(glide.scale / camera.view().scale) > 0)) {
        if (glide.time === undefined) wheel = arrive(wheel ?? camera.view(), glide)
        glide = undefined
      }
      const from = wheel ?? camera.view()
      let still: boolean
      if (at && (glide || (!drag && Math.abs(dy) >= notch && !reduced.matches))) {
        // Measured from the destination, so quick notches add up in full.
        const start = { ...from, scale: glide?.scale ?? from.scale }
        const { scale } = camera.project(start, at, at, zoomFactor(dy))
        still = !wheel && scale === from.scale
        glide = { speed: 0, ...glide, at, scale }
      } else if (at) {
        wheel = camera.project(from, at, at, zoomFactor(dy))
        still = wheel.scale === from.scale
      } else {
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
        wheel = {
          scale: from.scale,
          x: from.x + (sideways ? dy : dx) * sx,
          y: from.y + (sideways ? 0 : dy) * sy,
        }
        still = wheel.x === from.x && wheel.y === from.y
      }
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
    busy: () => !!wheel || !!glide || moving || !!pinch,
    dispose() {
      cancel()
      scope.abort()
    },
  }
}
