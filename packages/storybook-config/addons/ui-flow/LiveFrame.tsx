import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { ArrowLeft, RotateCcw, Expand, Shrink, Scan, X } from 'lucide-react'
import { actions, connectFrame, exitPreview, exitShortcut, type Visit } from './inspect'
import type { InspectPayload } from '../ds-devmode/constants'
import type { MapData } from './scene'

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
    const layout = () => {
      const box = anchor.getBoundingClientRect(),
        base = zone.getBoundingClientRect()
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
      const slot = child.parentElement!
      slot.style.cssText =
        'left:' +
        left +
        'px;top:' +
        top +
        'px;width:' +
        data.width * factor +
        'px;height:' +
        data.height * factor +
        'px'
      child.style.transform = 'scale(' + factor + ')'
    }
    const pane = anchor.closest('.uf-scroll')
    pane?.addEventListener('uf-viewchange', layout)
    const ro = new ResizeObserver(layout)
    ro.observe(zone)
    ro.observe(anchor)
    window.addEventListener('scroll', layout, true)
    layout()
    return () => {
      ro.disconnect()
      pane?.removeEventListener('uf-viewchange', layout)
      window.removeEventListener('scroll', layout, true)
    }
  }, [paused, expanded, floating, actual, visit.area, data, rev])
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
          {!paused && expanded && phase === 'loading' && (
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
