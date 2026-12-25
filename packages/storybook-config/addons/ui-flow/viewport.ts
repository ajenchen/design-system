import { useCallback, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { bindGestures, distance, type Point } from './gestures'
import { maxLabelScale } from './scene'

export type View = Point & { scale: number }
/** The label the reader points at, the point of the plane it hangs from, and how
 * it looks there. A note shows its number, or only a dot while its text is in view.
 * A title has smaller letters from afar. `part` is its text or one of its icons. */
export type Grip = Point & { el: HTMLElement; look?: string; part?: HTMLElement }
type Bounds = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>
/** For what keeps its size while the plane grows. `left` and `top` snap to whole
 * plane pixels first, which is far off the wire once the plane is enlarged. */
export const pinned = (x: number, y: number) => ({ '--x': x + 'px', '--y': y + 'px' }) as CSSProperties
const arrowSize = 12
/** The size of a label on screen. It keeps still up close and shrinks with the plane from afar. */
const labelSize = (scale: number) => Math.min(1, scale * maxLabelScale)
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
      return { el, area, card: el.matches('.uf-card'), title: el.matches('h3'), ratio: Number(el.style.scale) }
    },
  )
  // The text of a note keeps its size on screen around the point it hangs from.
  // Where it lies at any scale then follows without another measurement.
  const cards = labels.flatMap(({ el, card, ratio }) => {
    if (!card) return []
    const [dx, dy] = el.style.transformOrigin.split(' ').map(parseFloat)
    const { left, top } = bounds(el)
    const own = ratio || 1
    const mark = el.parentElement!
    const [w, h] = [el.offsetWidth, el.offsetHeight]
    const pin = mark.querySelector<HTMLElement>('.uf-pin')!
    const at = (name: string) => parseFloat(pin.style.getPropertyValue(name))
    const away = Math.hypot(at('--beside-x') - at('--x'), at('--beside-y') - at('--y'))
    return [{ mark, pin, away, x: left + dx * own, y: top + dy * own, dx, dy, w, h, open: 'open' in mark.dataset }]
  })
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
  return { labels, cards, arrows, lines }
}

/** The plane has stable geometry. Only the camera moves, so every frame and wire
 * shares one scale. Retain native scrolling for tab focus and accessibility.
 * Paint every frame at its real scale. A layer promoted while moving stretches
 * its first picture and redraws it at each pause, so between two wheel notches
 * text would first land a pixel off and then be corrected. */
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
  // From the first to the last thing drawn, for all tasks and for each one. Tasks side
  // by side get columns of equal width, so a short one leaves the end of its column empty.
  let drawn = { left: 0, width: 1 }
  const spans = new Map<HTMLElement, typeof drawn>()
  // The transform carries subpixel offsets. Native scrolling stays available
  // for keyboard focus, but its finite integer range never clips a gesture.
  let translation = { x: 0, y: 0 }
  let lastCenter = { x: 0, y: 0 }
  let frames = new Map<HTMLElement, Point & { w: number; h: number }>()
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
  let framing: 'initial' | 'fit' | 'screen' | 'manual' = 'initial'
  // The screen that fills the canvas, for as long as nothing moves it.
  let filling: HTMLElement | undefined
  // Load a full-size image as soon as the view needs that resolution. Swapped
  // while the plane is still growing it goes unnoticed. After a pause, every
  // screen would visibly change at once.
  function sharpen() {
    if (scale * base * window.devicePixelRatio <= 1 / 3) return
    for (const [el, point] of frames) {
      if (
        Math.abs(point.x * scale - stable.x - lastCenter.x) > lastCenter.x + (point.w * scale) / 2 ||
        Math.abs(point.y * scale - stable.y - lastCenter.y) > lastCenter.y + (point.h * scale) / 2
      )
        continue
      const img = el.querySelector<HTMLImageElement>('img[data-full]')
      const src = img?.dataset.full
      if (img && src && img.getAttribute('src')?.includes('.thumb.webp') && !img.dataset.failedFull)
        replace(img, src)
    }
  }
  // Swapping the URL first blanks the screen for a paint while the new image is
  // decoded. Decode it aside, then replace pixels with pixels.
  const decoding = new WeakSet<HTMLImageElement>()
  function replace(img: HTMLImageElement, src: string) {
    if (decoding.has(img)) return
    decoding.add(img)
    const next = new Image()
    next.src = src
    const swap = () => {
      decoding.delete(img)
      if (!img.isConnected || img.dataset.full !== next.getAttribute('src')) return
      img.decoding = 'sync'
      img.src = src
    }
    next.decode().then(swap, swap)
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
  // Where the canvas lies in the window, as of the latest input.
  let seen = { left: 0, top: 0 }
  function localizer() {
    const box = pane.getBoundingClientRect()
    seen = box
    // Only an ancestor that scales the canvas changes the unit. In a browser at
    // 110% the box has a fraction that client sizes round away. Taken for a
    // scale, it is a pixel off at the pointer and a dozen after a deep zoom.
    const unit = (own: number, shown: number) => (Math.abs(own - shown) < 1 ? 1 : own / shown)
    const sx = unit(pane.clientWidth, box.width)
    const sy = unit(pane.clientHeight, box.height)
    return (pt: Point) => ({
      x: (pt.x - box.left) * sx,
      y: (pt.y - box.top) * sy,
    })
  }
  // A title, a number or a note keeps its size while the screens grow, so what
  // the reader points at is no point of the plane. Zooming on a title would
  // carry it a thousand pixels away. Find the point of the plane it hangs from.
  function grip(at: Point): Grip | undefined {
    if (!items) return
    // A number trades places with a dot further off. The hand rests, or shakes
    // a little, and still means the same note after a pause.
    if (pointed && pointed.held.el.isConnected && distance(at, pointed.at) < 3) {
      const { view } = pointed
      if (view.scale === stable.scale && distance(view, stable) < 0.5) return pointed.held
    }
    const box = seen
    const x = (at.x + stable.x) / scale
    const y = (at.y + stable.y) / scale
    const under = (el: Element) => {
      const r = el.getBoundingClientRect()
      const left = r.left - box.left
      const top = r.top - box.top
      return at.x >= left && at.x <= left + r.width && at.y >= top && at.y <= top + r.height
    }
    const visible = (el: Element) => el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false
    // What is painted last lies on top.
    for (const { el, area } of [...items.labels].reverse()) {
      if (x < area.left || x > area.right || y < area.top || y > area.bottom) continue
      // The marker of a trigger lets the pointer through to the screen below.
      if (el.matches('.uf-dot')) continue
      // A heading's box is much wider than its words.
      // From afar its description is there but hidden, and nobody points at that.
      const parts = el.matches('.uf-summary, h3') ? Array.from(el.children as HTMLCollectionOf<HTMLElement>) : [el]
      const part = parts.find((one) => under(one) && visible(one))
      if (part) return hang(el, el.matches('h3') ? part : undefined)
    }
  }
  // A note shows its number, the same number in a place of its own once texts
  // unfold, or a dot. A title changes its letters and the room of its icons.
  const form = (el: Element) => {
    if (el.matches('h3')) return world.dataset.overview! + world.dataset.far
    if (!el.matches('.uf-pin')) return
    return el.closest('.uf-note[data-open]') ? 'dot' : world.dataset.notes
  }
  // Where a label hangs, read off the picture on display.
  function hang(el: HTMLElement, part?: HTMLElement): Grip {
    const r = el.getBoundingClientRect()
    const css = getComputedStyle(el)
    const [left, top] = css.transformOrigin.split(' ').map(parseFloat)
    // A number that steps aside for a line keeps that distance at any scale.
    const { e, f } = new DOMMatrix(css.transform)
    // The icons of a title keep to the other end of the row, over the screen's right edge.
    const across = part && part !== el.firstElementChild ? r.width : ((left - e) * r.width) / el.offsetWidth
    return {
      el,
      part,
      look: form(el),
      x: (r.left - seen.left + across + stable.x) / scale,
      y: (r.top - seen.top + ((top - f) * r.height) / el.offsetHeight + stable.y) / scale,
    }
  }
  // The last label zoomed on, for as long as nothing else moves the view.
  let pointed: { at: Point; held: Grip; view: View } | undefined
  /** The number and the dot of a note trade places, and a title changes its letters.
   * Bring the one on display to the pointer before anybody sees it anywhere else. */
  function trade(held: Grip, at: Point, rests = true) {
    const keep = () => (pointed = rests ? { at, held, view: stable } : undefined)
    keep()
    const gap = strayed(held, at)
    if (!gap) return
    pan(stable.x + gap.x, stable.y + gap.y, true)
    keep()
  }
  function strayed(held: Grip, at: Point): Point | undefined {
    if (!held.look || held.look === form(held.el) || !held.el.isConnected) return
    Object.assign(held, hang(held.el, held.part))
    const r = (held.part ?? held.el).getBoundingClientRect()
    if (!r.width) return
    const x = r.left - seen.left
    const y = r.top - seen.top
    if (at.x >= x && at.x <= x + r.width && at.y >= y && at.y <= y + r.height) return
    return { x: x + r.width / 2 - at.x, y: y + r.height / 2 - at.y }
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
  // The label a zoom holds on to, unless something else moved the view since.
  const kept = () =>
    pointed && pointed.view.scale === stable.scale && distance(pointed.view, stable) < 0.5
      ? pointed.held.el
      : undefined
  function decorate(holding = kept()) {
    if (!items) return
    const ratio = Math.min(1 / scale, maxLabelScale)
    const size = Math.min(28, arrowSize / scale)
    const overview = String(scale < 0.62)
    if (world.dataset.overview !== overview) world.dataset.overview = overview
    // How far the titles shrank, in steps. Their buttons need more room to press.
    const shown = labelSize(scale)
    const far = shown >= 1 ? '' : shown >= 0.7 ? '1' : shown >= 0.5 ? '2' : shown >= 0.375 ? '3' : shown >= 0.25 ? '4' : '5'
    if (world.dataset.far !== far) world.dataset.far = far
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
      // A title keeps its size on screen, and its row is as wide as the frame.
      if (label.title) label.el.style.width = 100 / ratio + '%'
      label.ratio = ratio
    }
    // A dot only makes sense next to its text. While any of that lies outside
    // the window, the number stays at the element.
    for (const one of items.cards) {
      const left = one.x * scale - stable.x - one.dx * shown
      const top = one.y * scale - stable.y - one.dy * shown
      // Held by a zoom, the dot will slide to where its number is now and the text
      // moves along. Without room for that, the two would trade places forever.
      const room = one.pin === holding && !one.open ? one.away * scale + 24 : -1
      const open =
        notes === 'text' &&
        left > room &&
        top > room &&
        left + one.w * shown < 2 * lastCenter.x - room &&
        top + one.h * shown < 2 * lastCenter.y - room
      if (one.open === open) continue
      one.mark.toggleAttribute('data-open', (one.open = open))
    }
    const pen = Math.min(1, 1 / scale)
    for (const one of items.lines) {
      // Every change lays the line out again. Skip what nobody can see, but
      // never let a visible line swell in steps. Settle updates the rest.
      if (one.pen === pen || (endFrame && !near(one.area, 8))) continue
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
  // The diagram has one size for every window. In a large one, enlarge it to fill the
  // canvas, but never beyond the prototype's own size, where it would only turn blurry.
  const overviewScale = () =>
    Math.min(1 / base, (2 * lastCenter.x) / drawn.width, (2 * lastCenter.y) / modelHeight)
  // A whole flow on a narrow display can be smaller than the usual 6%.
  // Reversing a gesture must still reach the original overview.
  const minimum = () => Math.min(0.06 / base, overviewScale())
  function draw(next: number) {
    scale = next
    change(scale * base, minimum() * base)
  }
  function transform(x: number, y: number, left: number, top: number) {
    const holding = kept()
    translation = { x: left - x, y: top - y }
    world.style.transform = `translate(${translation.x}px, ${translation.y}px) scale(${scale})`
    stable = { x: left - translation.x, y: top - translation.y, scale }
    decorate(holding)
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
    // Reuse its padding while the whole plane still fits.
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
      if (!endFrame) pane.dataset.animating = world.dataset.moved = 'true'
      scheduleEnd()
      // Hold native scroll and the extent still. All of a frame's motion
      // lives in a single transform, including subpixel and negative deltas.
      transform(x, y, left, top)
    } else {
      if (endFrame) cancel()
      pointed = undefined
      rebase(x, y)
    }
    framing = 'manual'
    pane.dispatchEvent(new CustomEvent('uf-viewchange', { detail: moving ? stable : null }))
    if (!moving) pane.dispatchEvent(new Event('uf-viewend'))
  }
  function project(start: View, at: Point, to: Point, multiple: number, held?: Grip): View {
    const value = clamp(start.scale * multiple, Math.min(start.scale, minimum()), Math.max(1, 4 / base))
    if (value === start.scale && at.x === to.x && at.y === to.y) return start
    const k = value / start.scale
    if (held) {
      // Keep the same letter of the label under the pointer at any scale.
      const root = { x: held.x * start.scale - start.x, y: held.y * start.scale - start.y }
      const grown = labelSize(value) / labelSize(start.scale)
      to = { x: to.x - (at.x - root.x) * grown, y: to.y - (at.y - root.y) * grown }
      at = root
    }
    return { scale: value, x: (start.x + at.x) * k - to.x, y: (start.y + at.y) * k - to.y }
  }
  function apply(next: View, moving = true) {
    // Read the native pan offsets before writing a new percentage to the
    // toolbar. A wheel event may be the first input after a quiet period.
    const changed = next.scale !== scale
    scale = next.scale
    pan(next.x, next.y, moving)
    if (changed) change(scale * base, minimum() * base)
    sharpen()
  }
  function move(start: View, at: Point, to: Point, multiple: number, held?: Grip) {
    apply(project(start, at, to, multiple, held))
  }
  function zoom(multiple: number, pointer?: Point) {
    const at = pointer ?? center()
    const held = pointer && grip(pointer)
    move(view(), at, at, multiple, held)
    if (held) trade(held, at)
  }
  // One screen with its title, as large as the canvas allows but never blown up
  // beyond its own size, where it would only turn blurry.
  function closeUp(el: HTMLElement): View | undefined {
    const screen = frames.get(el)
    if (!screen) return
    const edge = 24
    const title = 32
    const mid = center()
    // A panel can cover the whole canvas. Keep the view until there is room again.
    if (!mid.x || !mid.y) return
    const value = clamp(
      Math.min((2 * (mid.x - edge)) / screen.w, (2 * (mid.y - edge) - title) / screen.h, 1 / base),
      minimum(),
      4 / base,
    )
    return {
      scale: value,
      x: screen.x * value - mid.x,
      y: screen.y * value - mid.y - title / 2,
    }
  }
  function fill(el: HTMLElement, next = closeUp(el), moving = true) {
    if (!next) return
    draw(next.scale)
    pan(next.x, next.y, moving)
    sharpen()
    framing = 'screen'
    filling = el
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
        w: r.width / unit,
        h: r.height / unit,
      })
    }
    // Transformed captions add overflow to scrollWidth. That overflow is
    // zoom-dependent and must never feed back into the next fit on resize.
    const width = Number(world.dataset.planeWidth)
    const height = world.offsetHeight
    modelWidth = width
    modelHeight = height
    // Never closer than one plain window, so a short task stays in the middle of it.
    const span = (parts: number[][], from: number, to: number) => {
      const first = Math.min(...parts.map(([left]) => left))
      const last = Math.max(...parts.map(([, right]) => right))
      const wide = Math.max(last - first, Math.min(world.offsetWidth, to - from))
      return { left: clamp((first + last - wide) / 2, from, to - wide), width: wide }
    }
    const every: number[][] = []
    spans.clear()
    for (const section of Array.from(world.querySelectorAll<HTMLElement>('[data-task]'))) {
      const at = (el: Element) => (el.getBoundingClientRect().left - worldBox.left) / unit
      const plane = section.querySelector<HTMLElement>('.uf-plane')!
      const title = section.querySelector<HTMLElement>('.uf-summary h2')!
      // A caption grows from its left edge as the plane shrinks, and its padding with it.
      // Add up the unscaled offsets, or this zoom would feed into the next fit.
      let inset = 0
      for (let el: HTMLElement | null = title; el && el !== section; el = el.offsetParent as HTMLElement | null)
        inset += el.offsetLeft
      const parts = [
        [at(plane), at(plane) + plane.offsetWidth],
        [at(section) + inset, at(section) + inset + title.offsetWidth],
      ]
      every.push(...parts)
      spans.set(section, span(parts, at(section), at(section) + section.offsetWidth))
    }
    drawn = span(every, 0, width)
    base = ratio
    lastCenter = mid
    if (mode === 'fit') return fit(active)
    if (mode === 'screen' && filling && frames.has(filling)) return fill(filling, undefined, false)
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
    pan((drawn.left + drawn.width / 2) * value - mid.x, (modelHeight * value) / 2 - mid.y)
    framing = 'initial'
  }
  function fit(section: HTMLElement, moving = false) {
    const span = spans.get(section)
    if (!span) return
    const value = Math.min(
      1 / base,
      pane.clientWidth / span.width,
      pane.clientHeight / section.offsetHeight,
    )
    // A long journey in a short viewport can require less than the
    // manual 6% limit. A subsequent pan must not snap it back to 6%.
    if (!(value > 0)) return
    draw(value)
    pan((span.left + span.width / 2) * value - center().x, section.offsetTop * value, moving)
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
    grip,
    trade,
    closeUp,
    fill,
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
  const travelRef = useRef<(el: HTMLElement) => void>(undefined)
  const latest = useRef({ active })
  latest.current = { active }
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
    travelRef.current = gestures.travel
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
      const img = canvas.querySelector('[data-step]')
      const section = activeSection()
      if (img && section) lens.layout(Number(canvas.dataset.base), section)
    }
    const observer = new ResizeObserver(update)
    // The pictures arrive after the first layout, too late for the sharpening it asks for.
    const controls = new MutationObserver(() => {
      lens.refreshLabels()
      lens.sharpen()
    })
    controls.observe(canvas, { childList: true, subtree: true })
    pane.addEventListener('scroll', lens.remember)
    pane.addEventListener('uf-viewend', lens.sharpen)
    observer.observe(pane)
    observer.observe(canvas)
    update()
    return () => {
      travelRef.current = undefined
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
    ratio,
    zoomBar,
    all: () => cameraRef.current?.all(),
    isFitted: () => cameraRef.current?.isFitted() ?? false,
    isAll: () => cameraRef.current?.isAll() ?? true,
    fit,
    zoom: (factor: number) => cameraRef.current?.zoom(factor),
    original: () => cameraRef.current?.original(),
    focus: (screen: HTMLElement) => travelRef.current?.(screen),
    jump: (section: HTMLElement, frame?: HTMLElement | null) => {
      const lens = cameraRef.current
      if (!lens) return
      if (!frame && (lens.isAll() || lens.view().scale < 0.9 || lens.view().scale > 1.6)) lens.fit(section)
      else lens.jump(section, frame)
    },
  }
}
