import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { ArrowLeft, RotateCcw, Expand, Shrink, Scan, X } from 'lucide-react'
import { actions, connectFrame, type Visit } from './inspect'
import type { MapData } from './scene'

export function Control({
  onClick,
  ...props
}: Omit<ComponentProps<'button'>, 'onClick' | 'ref'> & { onClick: () => void }) {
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
  close,
  expand,
}: Props) {
  const [rev, reload] = useState(0)
  const [phase, setPhase] = useState('loading')
  const [actual, full] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  // An interactive session can move away from its starting state. Never replace
  // the recorded frame or its trigger positions with the changed product UI.
  const floating = interactive && !expanded
  useLayoutEffect(() => {
    // Storybook sends every preview event to its immediate parent. Give the
    // replay a blank parent so args, story lifecycle and Dev Mode cannot echo.
    const doc = frame.current!.contentDocument!
    const child = doc.createElement('iframe')
    doc.body.style.margin = '0'
    child.dataset.ufNode = visit.id
    child.title = title
    child.style.cssText = 'display:block;width:100vw;height:100vh;border:0'
    doc.body.replaceChildren(child)
    setPhase('loading')
    const detach = connectFrame(child, visit, (error) => setPhase(error ?? 'ready'))
    const url = new URL('iframe.html', document.baseURI)
    url.searchParams.set('id', storyId)
    url.searchParams.set('viewMode', 'story')
    url.searchParams.set('args', 'node:' + visit.id)
    child.src = url.href
    return () => {
      detach()
      child.remove()
    }
  }, [rev, storyId, visit, title])
  useLayoutEffect(() => {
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
    const ro = new ResizeObserver(layout)
    ro.observe(zone)
    ro.observe(anchor)
    window.addEventListener('scroll', layout, true)
    layout()
    return () => {
      ro.disconnect()
      window.removeEventListener('scroll', layout, true)
    }
  })
  useLayoutEffect(() => {
    if (phase === 'loading' && expanded) stage.current?.scrollTo(0, 0)
  }, [phase, expanded])
  const failure = !['ready', 'loading'].includes(phase)
  return (
    <>
      <div className="uf-livebar" data-expanded={expanded}>
        <Control onClick={close}>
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
      <div
        ref={stage}
        className="uf-stage"
        data-expanded={expanded}
        data-floating={floating}
        data-ready={phase === 'ready'}
      >
        <div className="uf-slot">
          <img className="uf-loading" alt="" hidden={!expanded || phase !== 'loading'} src={visit.area.src} />
          <iframe
            key={rev}
            ref={frame}
            title={'原型 · ' + title}
            data-uf-viewport={visit.id}
            width={data.width}
            height={data.height}
            tabIndex={expanded ? 0 : -1}
          />
        </div>
      </div>
      {phase !== 'ready' && (
        <div className="uf-progress" role={failure ? 'alert' : 'status'}>
          {failure ? phase : '正在還原「' + title + '」'}
          {failure && <Control onClick={() => reload(rev + 1)}>重試</Control>}
          <Control aria-label="取消開啟" onClick={close}>
            <X size={16} />
          </Control>
        </div>
      )}
    </>
  )
}
