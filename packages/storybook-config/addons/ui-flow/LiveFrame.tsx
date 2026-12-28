import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { actions, connectFrame, exitPreview, type Visit } from './inspect'
import type { InspectPayload } from '../ds-devmode/constants'
import { projectMeasures } from '../ds-devmode/utils/overlay'
import type { MapData } from './scene'
import type { View } from './viewport'
import { storyUrl } from './storyUrl'

export function Control({
  onClick,
  ...props
}: Omit<ComponentProps<'button'>, 'onClick' | 'ref'> & {
  onClick: () => void
}) {
  return (
    <button
      type="button"
      {...props}
      onClick={onClick}
      ref={(el) => {
        if (el) actions.set(el, onClick)
      }}
    />
  )
}
type Props = {
  visit: Visit
  storyId: string
  data: MapData
  title: string
  close: () => void
}
export function LiveFrame({ visit, storyId, data, title, close }: Props) {
  const [rev, reload] = useState(0)
  const [phase, setPhase] = useState('loading')
  const [recorded, outline] = useState<InspectPayload['rect']>()
  const slot = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const border = useRef<HTMLDivElement>(null)
  const redlines = useRef<HTMLDivElement>(null)
  const spec = useRef<InspectPayload | undefined>(undefined)
  const refresh = useRef<(() => void) | undefined>(undefined)
  const bridge = useRef<ReturnType<typeof connectFrame> | null>(null)
  const node = visit.id
  const failed = !['ready', 'loading'].includes(phase)
  // The manager panel may be closed. After a second the canvas says so too.
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (phase !== 'loading' || recorded) return
    const timer = window.setTimeout(() => setSlow(true), 1000)
    return () => window.clearTimeout(timer)
  }, [phase, recorded, visit, rev])
  useLayoutEffect(() => {
    // Storybook sends every preview event to its immediate parent. Give the
    // replay a blank parent so args, story lifecycle and Dev Mode cannot echo.
    // A new document delays the answer to the click, and most picks never
    // replay. Add it after the answer is on screen, or when a replay needs it.
    const parent = document.createElement('iframe')
    parent.title = '原型 · ' + title
    parent.dataset.ufViewport = node
    parent.width = String(data.width)
    parent.height = String(data.height)
    parent.tabIndex = -1
    const host = () => {
      if (!parent.isConnected && slot.current) {
        slot.current.append(parent)
        parent.contentDocument!.body.style.margin = '0'
      }
      return parent
    }
    const idle = window.setTimeout(host, 400)
    const child = document.createElement('iframe')
    child.dataset.ufNode = node
    child.style.cssText = 'display:block;width:100vw;height:100vh;border:0'
    spec.current = undefined
    setPhase('loading')
    const connection = connectFrame(
      child,
      node,
      (error) => {
        if (!error) outline(undefined)
        setPhase(error ?? 'ready')
      },
      storyId,
      data,
      outline,
      storyUrl(document.location.href, storyId, node),
      (payload) => {
        spec.current = payload
        refresh.current?.()
      },
      host,
    )
    bridge.current = connection
    return () => {
      bridge.current = null
      window.clearTimeout(idle)
      connection.dispose()
      child.remove()
      parent.remove()
    }
  }, [rev, storyId, node, data, title])
  useLayoutEffect(() => {
    const child = bridge.current!.frame
    child.title = title
    bridge.current?.sync(visit)
  }, [rev, storyId, node, title, data, visit])

  useLayoutEffect(() => {
    const child = bridge.current!.frame
    const exit = () => {
      visit.origin.focus({ preventScroll: true })
      close()
    }
    child.addEventListener(exitPreview, exit)
    return () => child.removeEventListener(exitPreview, exit)
  }, [rev, storyId, node, data, visit.origin, close])
  useLayoutEffect(() => {
    const zone = stage.current!
    const surface = slot.current!
    const anchor = visit.area
    const pane = anchor.closest<HTMLElement>('.uf-scroll')
    let previous = ''
    let showGuides = () => {}
    refresh.current = () => showGuides()
    // Read layout on entry or reflow. During motion use the exact camera
    // projection that moved the image, without forcing a second layout.
    const world = anchor.closest<HTMLElement>('.uf-world')
    const app = anchor.closest<HTMLElement>('.uf-app')
    let projectBox: ((view: View) => DOMRect) | undefined
    let base: DOMRect
    // The number of a note says which one it is. A dot says nothing by itself.
    const marks = anchor.closest('.uf-plane')?.querySelectorAll(`[data-of="${node}"] .uf-pin > .uf-number`)
    const numbers = () =>
      app?.dataset.notes === 'false'
        ? []
        : Array.from(marks ?? []).flatMap((el) => {
            if (el.closest('[data-open]')) return []
            const { left, top, width, height } = el.getBoundingClientRect()
            return [{ left: left - base.left - 1, top: top - base.top - 1, width: width + 2, height: height + 2 }]
          })
    const layout = (view?: View) => {
      let box: DOMRect
      if (view && projectBox) box = projectBox(view)
      else {
        box = anchor.getBoundingClientRect()
        base = zone.getBoundingClientRect()
        if (world && pane) {
          const port = pane.getBoundingClientRect()
          const origin = world.getBoundingClientRect()
          const k = world.offsetWidth / origin.width
          const x = (box.left - origin.left) * k,
            y = (box.top - origin.top) * k
          const w = box.width * k,
            h = box.height * k
          projectBox = (camera) =>
            new DOMRect(
              port.left + x * camera.scale - camera.x,
              port.top + y * camera.scale - camera.y,
              w * camera.scale,
              h * camera.scale,
            )
        }
      }
      const factor = box.width / data.width
      const left = box.left - base.left
      const top = box.top - base.top
      // Keep the current comparison while zooming about that same pixel.
      // When panning, hit-test the new location once the gesture settles.
      if (
        over &&
        pointer &&
        (Math.abs(box.left + box.width * over.x - pointer.clientX) > 1 ||
          Math.abs(box.top + box.height * over.y - pointer.clientY) > 1)
      )
        clearComparison()
      const key = [left, top, factor, base.width, base.height].join('/')
      if (previous === key) return
      previous = key
      // Scale one stable surface. Never resize the running document or change
      // its layout box during a wheel gesture.
      if (!surface.style.transform)
        surface.style.cssText = `top:0;left:0;width:${data.width}px;height:${data.height}px;transform-origin:0 0`
      surface.style.transform = `translate(${left}px,${top}px) scale(${factor})`
      // Keep the two-pixel border off the scaled document. Repainting
      // an outline on the slot invalidates the live preview at each zoom.
      const edge = border.current
      if (edge) {
        edge.style.transform = `translate(${left}px,${top}px)`
        edge.style.width = data.width * factor + 'px'
        edge.style.height = data.height * factor + 'px'
      }
      showGuides = () => {
        const lines = redlines.current
        if (!lines) return
        const doc = bridge.current?.frame.contentDocument
        const project = !!spec.current
        doc?.documentElement?.toggleAttribute('data-uf-projected', project)
        if (!spec.current) lines.replaceChildren()
        else projectMeasures(lines, spec.current, factor, left, top, base.width, base.height, numbers())
      }
      showGuides()
    }
    // Keep the live frame transparent to wheel, pan and click. Only forward
    // normalized coordinates, never synthetic DOM pointer events.
    let pending = 0
    let pointer: PointerEvent | undefined
    let over: { x: number; y: number } | undefined
    function clearComparison() {
      cancelAnimationFrame(pending)
      pending = 0
      if (over) bridge.current?.compare()
      over = undefined
    }
    function leave() {
      pointer = undefined
      clearComparison()
    }
    function resumeHover() {
      const e = pointer
      if (!e || pending) return
      pending = requestAnimationFrame(() => {
        pending = 0
        if (!pointer || document.elementFromPoint(pointer.clientX, pointer.clientY) !== anchor) return leave()
        const box = anchor.getBoundingClientRect()
        const x = (pointer.clientX - box.left) / box.width
        const y = (pointer.clientY - box.top) / box.height
        if (!(x >= 0 && y >= 0 && x < 1 && y < 1)) return leave()
        over = { x, y }
        bridge.current?.compare({
          x,
          y,
          deep: pointer.ctrlKey || pointer.metaKey,
        })
      })
    }
    function hover(e: PointerEvent) {
      if (!pane || e.pointerType === 'touch' || e.buttons || e.target !== anchor) return leave()
      pointer = e
      if (!pane.dataset.animating) resumeHover()
    }
    pane?.addEventListener('uf-viewend', resumeHover)
    pane?.addEventListener('pointermove', hover)
    pane?.addEventListener('pointerleave', leave)
    // The canvas guards presses at window capture. A pane listener
    // never sees that down and keeps comparing at stale drag coordinates.
    window.addEventListener('pointerdown', leave, true)
    window.addEventListener('pointercancel', leave, true)
    const reflow = () => layout()
    const move = (e: Event) => layout((e as CustomEvent<View>).detail)
    pane?.addEventListener('uf-viewchange', move)
    const shown = new MutationObserver(() => showGuides())
    if (app) shown.observe(app, { attributeFilter: ['data-notes'] })
    const ro = new ResizeObserver(reflow)
    if (world) ro.observe(world)
    ro.observe(zone)
    ro.observe(anchor)
    pane?.addEventListener('scroll', reflow)
    layout()
    return () => {
      ro.disconnect()
      shown.disconnect()
      pane?.removeEventListener('uf-viewchange', move)
      pane?.removeEventListener('scroll', reflow)
      pane?.removeEventListener('uf-viewend', resumeHover)
      pane?.removeEventListener('pointermove', hover)
      pane?.removeEventListener('pointerleave', leave)
      window.removeEventListener('pointerdown', leave, true)
      window.removeEventListener('pointercancel', leave, true)
      refresh.current = undefined
      leave()
    }
  }, [visit.area, data, rev, node])

  return (
    <>
      <div
        ref={stage}
        className="uf-stage"
        aria-hidden="true"
        data-expanded="false"
        data-ready={phase === 'ready'}
      >
        <div ref={slot} className="uf-slot">
          {recorded && (
            <div
              data-uf-recorded=""
              style={{
                left: (recorded.x / data.width) * 100 + '%',
                top: (recorded.y / data.height) * 100 + '%',
                width: (recorded.width / data.width) * 100 + '%',
                height: (recorded.height / data.height) * 100 + '%',
              }}
            />
          )}
        </div>
        <div ref={border} className="uf-frame-border" aria-hidden="true" />
        <div ref={redlines} data-uf-measures="" aria-hidden="true" />
      </div>
      {createPortal(
        <>
          {slow && phase === 'loading' && !recorded && (
            <div className="uf-progress" role="status">
              正在讀取「{title}」的規格…
              <Control onClick={close}>取消</Control>
            </div>
          )}
          {failed && (
            <div className="uf-progress" role="alert">
              {phase}
              <Control onClick={() => reload(rev + 1)}>重試</Control>
              <Control aria-label="關閉提示" onClick={close}>
                <X size={16} />
              </Control>
            </div>
          )}
        </>,
        visit.area.closest('.uf-field')!,
      )}
    </>
  )
}
