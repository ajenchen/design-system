import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { MapData } from './scene'

type Sample = { picture: HTMLImageElement; x: number; y: number }

// The lens is a sibling of the camera. It never changes the scroll range,
// receives pointer events, or sends pointer positions to the Storybook manager.
export function Magnifier({ scroll, data }: { scroll: RefObject<HTMLDivElement | null>; data: MapData }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const pane = scroll.current!
    const lens = ref.current!
    const root = pane.closest('.uf-app')!
    const surface = lens.querySelector('canvas')!
    const ctx = surface.getContext('2d')
    if (!ctx) return
    const scope = new AbortController()
    const options = { capture: true, passive: true, signal: scope.signal }
    let pointer: Sample | undefined
    let finger: number | undefined
    let timer = 0,
      paint = 0
    let source: HTMLImageElement | undefined
    let full: HTMLImageElement | undefined
    let marks: Element | null = null
    const guides = new MutationObserver(schedule)
    function hide() {
      if (lens.dataset.visible === 'true') lens.dataset.visible = 'false'
    }
    function pause() {
      clearTimeout(timer)
      cancelAnimationFrame(paint)
      timer = paint = 0
      guides.disconnect()
      marks = null
      hide()
    }
    function reset() {
      pointer = finger = undefined
      pause()
    }
    function schedule() {
      if (pointer && !paint && !timer && !pane.dataset.animating && !pane.dataset.moving)
        paint = requestAnimationFrame(draw)
    }
    // Don't fetch a full image when sweeping across the overview. Reuse
    // the decoded thumbnail until the requested original has decoded.
    function image(picture: HTMLImageElement) {
      const url = picture.dataset.full
      if (!url || picture.dataset.failedFull || picture.getAttribute('src') === url) return picture
      if (picture !== source) {
        source = picture
        const next = new Image()
        full = next
        next.decoding = 'async'
        next.fetchPriority = 'low'
        next.src = url
        next
          .decode()
          .then(() => {
            if (next === full && pointer?.picture === picture) schedule()
          })
          .catch(() => {
            if (next === full) full = undefined
          })
      }
      return full?.complete && full.naturalWidth ? full : picture
    }
    function draw() {
      paint = 0
      if (!pointer || pane.dataset.animating || pane.dataset.moving) return hide()
      const { picture, x, y } = pointer
      if (document.elementFromPoint(x, y) !== picture || !picture.naturalWidth) return reset()
      // A live prototype can differ from the capture. Never show stale pixels.
      if (picture.closest('[data-inspected=true]') && root.querySelector('.uf-stage[data-ready=true]'))
        return reset()
      const box = picture.getBoundingClientRect()
      if (!box.width || !box.height || box.width >= data.width - 0.5) return hide()
      const slot = lens.getBoundingClientRect()
      const pad = finger === undefined ? 14 : 32
      if (x > slot.left - pad && y > slot.top - pad) return hide()
      const overlay = root.querySelector('[data-uf-measures]')
      if (overlay !== marks) {
        marks = overlay
        guides.disconnect()
        if (marks)
          guides.observe(marks, {
            childList: true,
            attributes: true,
            subtree: true,
            attributeFilter: ['style'],
          })
      }
      // Never obscure a pinned outline, a comparison end or its distance.
      // The projected marks and lens are on the same unscaled surface.
      // Include the actual bounds of centered and translated distance labels.
      if (marks?.childElementCount) {
        for (const mark of Array.from(marks.children)) {
          const box = mark.getBoundingClientRect()
          if (
            box.right > slot.left - 8 &&
            box.bottom > slot.top - 8 &&
            box.left < slot.right + 8 &&
            box.top < slot.bottom + 8
          )
            return hide()
        }
      }
      const sx = ((x - box.left) * data.width) / box.width
      const sy = ((y - box.top) * data.height) / box.height
      const frame = image(picture)
      const { width, height } = surface
      ctx!.clearRect(0, 0, width, height)
      ctx!.drawImage(frame, Math.round(width / 2 - sx), Math.round(height / 2 - sy), data.width, data.height)
      lens.dataset.stepId = picture.closest<HTMLElement>('[data-step]')?.dataset.step
      lens.dataset.sourceX = String(sx)
      lens.dataset.sourceY = String(sy)
      lens.dataset.visible = 'true'
    }
    function track(e: PointerEvent) {
      const touch = e.pointerType === 'touch'
      if (e.type === 'pointerdown') {
        reset()
        if (!touch || !e.isPrimary) return
        finger = e.pointerId
      } else if (touch) {
        if (finger !== e.pointerId) return
      } else if (e.buttons || finger !== undefined) return reset()
      const picture = e.target
      if (
        !(picture instanceof HTMLImageElement) ||
        !pane.contains(picture) ||
        !picture.matches('.uf-open:enabled img')
      )
        return reset()
      const changed = pointer?.picture !== picture
      pointer = { picture, x: e.clientX, y: e.clientY }
      if (changed) {
        pause()
        timer = window.setTimeout(
          () => {
            timer = 0
            schedule()
          },
          touch ? 210 : 80,
        )
      } else schedule()
    }
    function moving() {
      if (finger !== undefined) reset()
      else pause()
    }
    function resume() {
      if (!pointer || finger !== undefined) return
      const hit = document.elementFromPoint(pointer.x, pointer.y)
      if (hit !== pointer.picture) return reset()
      schedule()
    }
    const resize = new ResizeObserver(([entry]) => {
      reset()
      const { width, height } = entry.contentRect
      // Fixed corner even with a narrow or bottom-docked inspector.
      surface.width = 2 * Math.round(Math.min(120, width * 0.19))
      surface.height = 2 * Math.round(Math.min(68, height * 0.15, surface.width * 0.31))
    })
    resize.observe(pane)
    window.addEventListener('pointerdown', track, options)
    window.addEventListener('pointermove', track, options)
    window.addEventListener('pointerup', reset, options)
    window.addEventListener('pointercancel', reset, options)
    window.addEventListener('blur', reset, { signal: scope.signal })
    window.addEventListener('keydown', reset, options)
    pane.addEventListener('pointerleave', reset, options)
    pane.addEventListener('uf-viewchange', moving, options)
    pane.addEventListener('uf-viewend', resume, options)
    return () => {
      scope.abort()
      resize.disconnect()
      reset()
    }
  }, [scroll, data])
  return (
    <div ref={ref} className="uf-lens" aria-hidden="true" data-visible="false">
      <canvas />
    </div>
  )
}
