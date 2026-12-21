import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { ArrowLeft, RotateCcw, Expand, Shrink, Scan, X } from 'lucide-react'
import { actions, connectFrame, exitPreview, exitShortcut, type Visit } from './inspect'
import type { InspectPayload } from '../ds-devmode/constants'
import { projectMeasures } from '../ds-devmode/utils/overlay'
import type { MapData } from './scene'
import type { View } from './viewport'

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
  inspect: boolean
  interactive: boolean
  expanded: boolean
  paused?: boolean
  warming?: boolean
  discard?: () => void
  onResume?: () => void
  close: () => void
  expand: (value: boolean) => void
}
export function LiveFrame({
  visit,
  storyId,
  data,
  title,
  inspect,
  interactive,
  expanded,
  paused = false,
  warming,
  discard,
  onResume,
  close,
  expand,
}: Props) {
  const [rev, reload] = useState(0)
  const [phase, setPhase] = useState('loading')
  const [recorded, outline] = useState<InspectPayload['rect']>()
  const [actual, full] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const border = useRef<HTMLDivElement>(null)
  const redlines = useRef<HTMLDivElement>(null)
  const spec = useRef<InspectPayload | undefined>(undefined)
  const refresh = useRef<(() => void) | undefined>(undefined)
  const bar = useRef<HTMLDivElement>(null)
  const bridge = useRef<ReturnType<typeof connectFrame> | null>(null)
  const node = visit.id
  const seed = rev ? undefined : visit.plan?.start
  const initial = seed ?? node
  const direct = !!visit.plan?.direct && !!seed
  const failed = !['ready', 'loading'].includes(phase)
  useLayoutEffect(() => {
    if (warming && failed) discard?.()
  }, [warming, failed, discard])
  useLayoutEffect(() => {
    if (warming && direct && phase === 'ready')
      stage.current?.dispatchEvent(new Event('uf-prepared', { bubbles: true }))
  }, [warming, direct, phase])
  // An interactive session can move away from its starting state. Never replace
  // the recorded frame or its trigger positions with the changed product UI.
  const floating = interactive && !expanded
  useLayoutEffect(() => {
    // Storybook sends every preview event to its immediate parent. Give the
    // replay a blank parent so args, story lifecycle and Dev Mode cannot echo.
    const doc = frame.current!.contentDocument!
    const child = doc.createElement('iframe')
    doc.body.style.margin = '0'
    child.dataset.ufNode = initial
    if (seed) child.dataset.ufPrepared = ''
    child.style.cssText = 'display:block;width:100vw;height:100vh;border:0'
    doc.body.replaceChildren(child)
    spec.current = undefined
    setPhase('loading')
    const url = new URL('iframe.html', document.baseURI)
    url.searchParams.set('id', storyId)
    url.searchParams.set('viewMode', 'story')
    url.searchParams.set('args', 'node:' + initial)
    const connection = connectFrame(
      child,
      initial,
      (error) => {
        if (!error) outline(undefined)
        setPhase(error ?? 'ready')
      },
      storyId,
      data,
      outline,
      url.href,
      () => setPhase('loading'),
      (payload) => {
        spec.current = payload
        refresh.current?.()
      },
      direct ? () => reload((count) => count + 1) : undefined,
    )
    bridge.current = connection
    return () => {
      bridge.current = null
      connection.dispose()
      child.remove()
    }
  }, [rev, storyId, initial, data, seed, direct])

  // Transfer focus before continuing a prepared keyboard sequence. Doing
  // this after sync would redirect the next Enter to the return button.
  useLayoutEffect(() => {
    if (expanded && !paused) bar.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [expanded, paused, node])
  useLayoutEffect(() => {
    const child = frame.current!.contentDocument!.querySelector('iframe')!
    child.title = title
    const html = child.contentDocument?.documentElement
    if (!warming && html?.hasAttribute('data-uf-inert')) {
      html.inert = false
      html.removeAttribute('data-uf-inert')
    }
    bridge.current?.sync(visit, paused)
  }, [rev, storyId, node, title, data, visit, paused, warming])

  useLayoutEffect(() => {
    if (paused || !expanded) return
    const scope = new AbortController()
    const options = { capture: true, signal: scope.signal }
    const shortcut = (e: KeyboardEvent) => {
      if (exitShortcut(e)) close()
    }
    window.addEventListener('keydown', shortcut, options)
    frame.current?.contentWindow?.addEventListener('keydown', shortcut, options)
    frame.current?.contentDocument
      ?.querySelector('iframe')
      ?.addEventListener(exitPreview, () => close(), options)
    return () => scope.abort()
  }, [rev, storyId, node, title, paused, expanded, close])
  useLayoutEffect(() => {
    if (paused) return
    const zone = stage.current!,
      child = frame.current!
    const anchor = visit.area
    const pane = anchor.closest<HTMLElement>('.uf-scroll')
    const slot = child.parentElement!
    let previous = ''
    let showGuides = () => {}
    refresh.current = () => showGuides()
    // Read layout on entry or reflow. During motion use the exact camera
    // projection that moved the image, without forcing a second layout.
    const world = anchor.closest<HTMLElement>('.uf-world')
    let projectBox: ((view: View) => DOMRect) | undefined
    let base: DOMRect
    const layout = (view?: View) => {
      let box: DOMRect
      if (view && projectBox) box = projectBox(view)
      else {
        box = anchor.getBoundingClientRect()
        base = zone.getBoundingClientRect()
        if (world && pane && !expanded && !floating) {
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
      let factor = box.width / data.width
      let left = box.left - base.left
      let top = box.top - base.top
      if (expanded) {
        factor = actual ? 1 : Math.min(1, base.width / data.width, base.height / data.height)
        left = Math.max(0, (base.width - data.width * factor) / 2)
        top = Math.max(0, (base.height - data.height * factor) / 2)
      } else if (floating) {
        factor = Math.min(1, Math.min(360, base.width * 0.4) / data.width, (base.height * 0.32) / data.height)
        left = base.width - data.width * factor - 16
        top = base.height - data.height * factor - 58
      }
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
      if (expanded || floating) {
        slot.style.cssText = `left:${left}px;top:${top}px;width:${data.width * factor}px;height:${data.height * factor}px`
        child.style.transform = `scale(${factor})`
      } else {
        if (child.style.transform) child.style.transform = ''
        if (!slot.style.transform)
          slot.style.cssText = `top:0;left:0;width:${data.width}px;height:${data.height}px;transform-origin:0 0`
        slot.style.transform = `translate(${left}px,${top}px) scale(${factor})`
        // Keep the two-pixel border off the scaled document. Repainting
        // an outline on the slot invalidates the live preview at each zoom.
        const edge = border.current
        if (edge) {
          edge.style.transform = `translate(${left}px,${top}px)`
          edge.style.width = data.width * factor + 'px'
          edge.style.height = data.height * factor + 'px'
        }
      }
      showGuides = () => {
        const surface = redlines.current
        if (!surface) return
        const doc = child.contentDocument?.querySelector('iframe')?.contentDocument
        const project = !expanded && !floating && inspect && !!spec.current
        doc?.documentElement?.toggleAttribute('data-uf-projected', project)
        if (!project || !spec.current) surface.replaceChildren()
        else projectMeasures(surface, spec.current, factor, left, top, base.width, base.height)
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
        bridge.current?.compare({ x, y, deep: pointer.ctrlKey || pointer.metaKey })
      })
    }
    function hover(e: PointerEvent) {
      if (!pane || e.pointerType === 'touch' || e.buttons || e.target !== anchor) return leave()
      pointer = e
      if (!pane.dataset.animating) resumeHover()
    }
    if (inspect && !expanded && !floating) {
      pane?.addEventListener('uf-viewend', resumeHover)
      pane?.addEventListener('pointermove', hover)
      pane?.addEventListener('pointerleave', leave)
      // The canvas guards presses at window capture. A pane listener
      // never sees that down and keeps comparing at stale drag coordinates.
      window.addEventListener('pointerdown', leave, true)
      window.addEventListener('pointercancel', leave, true)
    }
    const reflow = () => layout()
    const move = (e: Event) => layout((e as CustomEvent<View>).detail)
    pane?.addEventListener('uf-viewchange', move)
    const ro = new ResizeObserver(reflow)
    if (world) ro.observe(world)
    ro.observe(zone)
    ro.observe(anchor)
    pane?.addEventListener('scroll', reflow)
    layout()
    return () => {
      ro.disconnect()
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
  }, [paused, expanded, floating, actual, visit.area, data, rev, inspect])
  useLayoutEffect(() => {
    if (phase === 'loading' && expanded) stage.current?.scrollTo(0, 0)
  }, [phase, expanded])

  return (
    <>
      {!paused && (
        <div ref={bar} className="uf-livebar" data-expanded={expanded}>
          <Control
            onClick={close}
            aria-keyshortcuts={expanded ? 'Shift+Escape' : undefined}
            title={expanded ? '回到流程（Shift + Esc）' : undefined}
          >
            {expanded ? (
              <>
                <ArrowLeft size={15} />
                回到流程
              </>
            ) : (
              <>
                <X size={15} />
                {floating ? '結束原型' : '取消選取'}
              </>
            )}
          </Control>
          {onResume && <Control onClick={onResume}>回到原型</Control>}
          <strong>{interactive ? '從「' + title + '」開始' : title}</strong>
          <span>{floating ? '關閉 Dev Mode 繼續操作' : inspect ? '檢閱規格' : '互動原型'}</span>
          {expanded && (
            <>
              <Control onClick={() => full(!actual)} aria-label={actual ? '適合視窗' : '原尺寸'}>
                <Scan size={15} />
                {actual ? '適合視窗' : '100%'}
              </Control>
              <Control onClick={() => reload(rev + 1)} aria-label="重播起始狀態">
                <RotateCcw size={15} />
                重播
              </Control>
            </>
          )}
          {inspect && (
            <Control onClick={() => expand(!expanded)} aria-label={expanded ? '縮回畫布' : '放大檢閱'}>
              {expanded ? <Shrink size={15} /> : <Expand size={15} />}
              {expanded ? '縮回畫布' : '放大檢閱'}
            </Control>
          )}
        </div>
      )}
      <div
        ref={stage}
        className={paused ? undefined : 'uf-stage'}
        aria-hidden={paused || (!expanded && !floating)}
        style={
          paused
            ? {
                position: 'absolute',
                visibility: 'hidden',
                pointerEvents: 'none',
                inset: 0,
                overflow: 'clip',
              }
            : undefined
        }
        data-expanded={expanded}
        data-floating={floating}
        data-ready={phase === 'ready'}
      >
        <div className={paused ? undefined : 'uf-slot'}>
          {/* A failed replay still has a valid capture. Keep the backdrop
              under its outline during inspection and until retry succeeds. */}
          {!paused && (expanded || floating) && phase !== 'ready' && (
            <img className="uf-loading" alt="" src={visit.area.src} />
          )}
          {recorded && !paused && inspect && (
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
          {floating && !paused && (
            <Control className="uf-resume" aria-label="放大目前原型以檢閱" onClick={() => expand(true)} />
          )}
          <iframe
            key={rev}
            ref={frame}
            title={'原型 · ' + title}
            data-uf-warm={warming ? node : undefined}
            data-uf-viewport={paused ? undefined : node}
            width={data.width}
            height={data.height}
            tabIndex={expanded && !paused && phase === 'ready' ? 0 : -1}
          />
        </div>
        {!paused && !expanded && !floating && (
          <div ref={border} className="uf-frame-border" aria-hidden="true" />
        )}
        {!paused && inspect && <div ref={redlines} data-uf-measures="" aria-hidden="true" />}
      </div>
      {!paused && (failed || (expanded && !recorded && phase === 'loading')) && (
        <div className="uf-progress" role={failed ? 'alert' : 'status'}>
          {failed ? phase : '正在還原「' + title + '」'}
          {failed && <Control onClick={() => reload(rev + 1)}>重試</Control>}
          <Control aria-label="取消開啟" onClick={close}>
            <X size={16} />
          </Control>
        </div>
      )}
    </>
  )
}
