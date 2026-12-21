import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as PE,
} from 'react'
import {
  ArrowUpRight,
  Workflow,
  Minus,
  Plus,
  Scan,
  Undo2,
  MousePointer2,
  X,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Move,
} from 'lucide-react'
import { Control, LiveFrame } from './LiveFrame'
import { useCanvasMode, type Visit } from './inspect'
import type { Flow } from './replay'
import { scene, type MapData } from './scene'
import '@qijenchen/storybook-config/ui-flow.css'

type Props = { graph: Flow; storyId: string; status?: string }
type Wire = ReturnType<typeof scene>['lines'][number]

function route(story: string, id: string) {
  const url = new URL('./', location.href)
  url.searchParams.set('path', '/story/' + story)
  url.searchParams.set('args', 'node:' + id)
  return url.href
}
const style = (left: number, top: number, width?: number, height?: number): CSSProperties => ({
  left,
  top,
  width,
  height,
})

export function FlowCanvas({ graph, storyId, status = '原型' }: Props) {
  const root = useRef<HTMLElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const [visit, show] = useState<Visit>()
  const [expanded, expand] = useState(false)
  const [interactive, setInteractive] = useState(false)
  function hideLens() {
    if (lens.current) lens.current.hidden = true
  }
  function magnify(e: PE<HTMLImageElement>) {
    const el = lens.current
    const pic = e.currentTarget
    if (!el || !data || !inspect || e.pointerType !== 'mouse' || e.buttons || ratio > 0.74) return
    const r = pic.getBoundingClientRect()
    const x = ((e.clientX - r.left) * data.width) / r.width
    const y = ((e.clientY - r.top) * data.height) / r.height
    el.style.backgroundImage = 'url("' + pic.src + '")'
    el.style.backgroundSize = data.width + 'px ' + data.height + 'px'
    el.style.backgroundPosition =
      'calc(50% - ' + (x - data.width / 2) + 'px) calc(50% - ' + (y - data.height / 2) + 'px)'
    el.dataset.side = e.clientX > width / 2 ? 'left' : 'right'
    el.hidden = false
  }
  function open(next: Visit) {
    hideLens()
    setPeek(undefined)
    setPinned(undefined)
    show(next)
    setInteractive(false)
    expand(!next.point)
  }
  function close() {
    if (visit && expanded) {
      const origin = visit.area.closest('a')
      requestAnimationFrame(() => origin?.focus({ preventScroll: true }))
    }
    show(undefined)
    expand(false)
  }
  const mode = useCanvasMode(root, open, (e) => begin(e))
  const inspect = mode !== 'off'
  useLayoutEffect(() => {
    if (inspect || !visit) return
    // Keep an interactive visit alive across Dev Mode and layout changes.
    // A canvas-only selection has no session to resume.
    if (expanded) setInteractive(true)
    else if (interactive) expand(true)
    else close()
  }, [inspect, visit, expanded, interactive])
  const tasks = graph.journeys.filter((j) => !j.branchOf)
  const [active, setActive] = useState(tasks[0].id)
  const [data, setData] = useState<MapData>()
  const [problem, setProblem] = useState('')
  const [returns, setReturns] = useState(false)
  const [zoom, setZoom] = useState(0)
  const [width, setWidth] = useState(0)
  const [pinned, setPinned] = useState<Wire>()
  const [peek, setPeek] = useState<Wire>()
  const [picked, setPicked] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | undefined>(undefined)
  const vertical = (t: Flow['journeys'][number]) =>
    width < 875 || (width < 1270 && t.path.length - t.path.indexOf(t.displayFrom ?? graph.start) > 3)
  function source(edge: Wire['edge']) {
    const destination = graph.nodes[edge.to]
    const trigger =
      destination.from === edge.from && destination.action === edge.action
        ? destination.trigger
        : graph.links.find((l) => l.from === edge.from && l.to === edge.to && l.action === edge.action)
            ?.trigger
    return trigger?.name ?? trigger?.key ?? edge.action
  }
  const prefix = './ui-flow/' + storyId + '/'
  const img = (id: string) => prefix + id + '.png'
  const task = tasks.find((t) => t.id === active) ?? tasks[0]
  const fit = data && width ? scene(graph, data, task, width, zoom, vertical(task), returns) : null
  const ratio = fit && data ? fit.w / data.width : 0
  const focus = useRef<string | undefined>(undefined)
  const scrollTimer = useRef<number | undefined>(undefined)
  useEffect(() => {
    const ac = new AbortController()
    fetch(prefix + 'anchors.json', { signal: ac.signal })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then((m) => {
        if (!m.width || !m.height || !Array.isArray(m.edges)) throw Error()
        setData(m)
      })
      .catch(() => {
        if (!ac.signal.aborted) setProblem('需重新量測原型的觸發位置。')
      })
    return () => ac.abort()
  }, [prefix])
  useLayoutEffect(() => {
    const el = scroll.current!
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    setWidth(el.clientWidth)
    return () => {
      observer.disconnect()
      clearTimeout(scrollTimer.current)
    }
  }, [])
  function go(id: string, step?: string) {
    setPeek(undefined)
    setPinned(undefined)
    if (visit && !expanded && !interactive && (step !== visit.id || !step)) close()
    setActive(id)
    setPicked(step ? id + '/' + step : '')
    hideLens()
    const pane = scroll.current!
    const section = pane.querySelector<HTMLElement>('[data-task="' + id + '"]')!
    const frame = step ? section.querySelector<HTMLElement>('[data-step="' + step + '"]') : null
    if (!frame) pane.scrollTo(0, section.offsetTop)
    else {
      const b = frame.getBoundingClientRect(),
        box = pane.getBoundingClientRect()
      pane.scrollTo({
        left: pane.scrollLeft + b.left - box.left + (b.width - box.width) / 2,
        top: pane.scrollTop + b.top - box.top + (b.height - box.height) / 2,
      })
    }
  }
  function resize(next: number) {
    const key = picked.startsWith(active + '/') ? picked.split('/')[1] : undefined
    focus.current = (!interactive && visit?.id) || key || ''
    setPeek(undefined)
    if (next === zoom) {
      go(active, key)
      return
    }
    setPinned(undefined)
    setZoom(next)
  }
  useLayoutEffect(() => {
    if (focus.current !== undefined && data) {
      const id = focus.current
      focus.current = undefined
      go(active, id)
    }
  }, [zoom])
  function adjust(up: boolean) {
    resize(Math.min(1.75, Math.max(0.15, Math.round((up ? ratio * 1.32 : ratio / 1.32) * 100) / 100)))
  }
  function onScroll() {
    hideLens()
    const el = scroll.current!
    clearTimeout(scrollTimer.current)
    scrollTimer.current = window.setTimeout(() => {
      let current = tasks[0].id
      for (const section of Array.from(el.querySelectorAll<HTMLElement>('[data-task]'))) {
        if (section.offsetTop <= el.scrollTop + Math.min(130, el.clientHeight * 0.24))
          current = section.dataset.task!
      }
      setActive(current)
    }, 70)
  }
  function begin(e: PointerEvent) {
    if (!scroll.current?.contains(e.target as Node)) return
    if (
      e.pointerType === 'touch' ||
      e.button !== 0 ||
      (e.target as HTMLElement).closest('button,a,[data-wire]')
    )
      return
    const el = scroll.current
    el.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop }
    el.dataset.moving = 'true'
  }
  function up(e: PE<HTMLDivElement>) {
    drag.current = undefined
    delete e.currentTarget.dataset.moving
  }
  function move(e: PE<HTMLDivElement>) {
    const d = drag.current
    if (d) e.currentTarget.scrollTo(d.left + d.x - e.clientX, d.top + d.y - e.clientY)
  }
  function follow(id: string, line: Wire) {
    go(id, line.edge.to)
    setPinned(line)
    setPeek(line)
  }
  const detail = peek ?? pinned
  const loupe = detail && data && !detail.edge.key ? detail.edge : null
  return (
    <main className="uf-app" ref={root} lang="zh-Hant" data-inspect={inspect} data-focus={expanded}>
      <div
        className="uf-map"
        ref={(el) => {
          if (el) el.inert = expanded
        }}
      >
        <header className="uf-toolbar">
          <div className="uf-brand">
            <Workflow size={20} aria-hidden />
            <h1>{graph.title}</h1>
            <span>{status}</span>
          </div>
          <nav aria-label="使用者任務">
            {tasks.map((t) => (
              <Control
                key={t.id}
                type="button"
                aria-pressed={active === t.id}
                disabled={!data}
                onClick={() => go(t.id)}
              >
                {t.title}
              </Control>
            ))}
          </nav>
          <div className="uf-bar">
            <Control
              title="顯示取消和返回路徑"
              aria-pressed={returns}
              onClick={() => {
                setPeek(undefined)
                setPinned(undefined)
                setReturns(!returns)
              }}
            >
              <Undo2 size={16} />
              返回線
            </Control>
            <span className="uf-separate" />
            <Control aria-label="縮小" onClick={() => adjust(false)} disabled={ratio <= 0.15}>
              <Minus size={16} />
            </Control>
            <Control title="顯示原尺寸" className="uf-pct" aria-label="原尺寸" onClick={() => resize(1)}>
              {Math.round(ratio * 100)}%
            </Control>
            <Control aria-label="放大" onClick={() => adjust(true)} disabled={ratio >= 1.75}>
              <Plus size={16} />
            </Control>
            <Control aria-label="適合視窗" title="適合視窗" onClick={() => resize(0)}>
              <Scan size={16} />
            </Control>
          </div>
        </header>
        <div
          ref={scroll}
          className="uf-scroll"
          tabIndex={0}
          role="region"
          aria-label="功能流程畫布"
          onScroll={onScroll}
          onPointerDown={(e) => begin(e.nativeEvent)}
          onPointerMove={move}
          onPointerUp={up}
          onLostPointerCapture={up}
          onPointerCancel={up}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setPeek(undefined)
              setPinned(undefined)
              setPicked('')
            }
            if (e.key === '+' || e.key === '=') adjust(true)
            if (e.key === '-') adjust(false)
            if (e.key === '0') resize(0)
          }}
        >
          {problem && (
            <div className="uf-alert" role="alert">
              {problem}
            </div>
          )}
          {data &&
            !!width &&
            tasks.map((t, ti) => {
              const narrow = vertical(t)
              const g = scene(graph, data, t, width, zoom, narrow, returns)
              const { w, h } = g
              const tag = 'uf-end-' + ti
              return (
                <section
                  className="uf-journey"
                  key={t.id}
                  aria-label={t.title}
                  data-task={t.id}
                  style={{ width: Math.max(g.width, width) }}
                >
                  <div className="uf-summary" style={{ width }}>
                    <h2>
                      <span>{String(ti + 1).padStart(2, '0')}</span>
                      {t.title}
                    </h2>
                    <p>{t.goal}</p>
                  </div>
                  <div className="uf-plane" style={{ height: g.height, width: g.width }}>
                    {g.frames.map((f) => {
                      const state = graph.nodes[f.id]
                      return (
                        <article
                          aria-label={state.title}
                          key={f.id}
                          className="uf-frame"
                          data-step={f.id}
                          data-picked={picked === t.id + '/' + f.id}
                          style={style(f.x, f.y, w, h)}
                        >
                          <a
                            className="uf-open"
                            href={route(storyId, f.id)}
                            onClick={(e) => {
                              if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
                              e.preventDefault()
                              open({ id: f.id, area: e.currentTarget.querySelector('img')! })
                            }}
                            aria-label={state.title + (inspect ? '，放大檢閱' : '，進入互動原型')}
                            title={state.detail}
                          >
                            <h3>
                              <span>{f.number}</span>
                              {state.title}
                              <ArrowUpRight size={15} />
                            </h3>
                            <img
                              onPointerMove={magnify}
                              onPointerLeave={hideLens}
                              src={img(f.id)}
                              alt=""
                              loading="lazy"
                              draggable={false}
                              onError={() => setProblem('有畫面未產生，請重新執行原型取景。')}
                            />
                          </a>
                        </article>
                      )
                    })}
                    <svg className="uf-wires" width={g.width} height={g.height} aria-hidden>
                      <defs>
                        {['go', 'return', 'branch', 'resume'].map((kind) => (
                          <marker
                            key={kind}
                            id={tag + kind}
                            markerUnits="userSpaceOnUse"
                            viewBox="0 0 12 12"
                            markerWidth="12"
                            markerHeight="12"
                            refX="10"
                            refY="6"
                            orient="auto"
                          >
                            <path
                              d="M1 1 L10 6 L1 11"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                              fill="none"
                              strokeWidth={2.6}
                              stroke={'var(--uf-' + kind + ')'}
                            />
                          </marker>
                        ))}
                      </defs>
                      {g.lines.map((l, i) => (
                        <g
                          key={i}
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          data-kind={l.kind}
                        >
                          <path d={l.path} stroke="white" strokeOpacity=".92" strokeWidth="5" />
                          <path
                            d={l.path}
                            stroke={'var(--uf-' + l.kind + ')'}
                            strokeDasharray={l.kind === 'return' ? '5 4' : undefined}
                            strokeWidth={detail?.edge === l.edge ? 3.5 : 2.2}
                            markerEnd={'url(#' + tag + l.kind + ')'}
                            data-label={l.edge.action}
                            style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                            onMouseEnter={() => setPeek(l)}
                            onMouseLeave={() => setPeek((prev) => (prev?.edge === l.edge ? undefined : prev))}
                            onClick={() => follow(t.id, l)}
                            data-wire={l.edge.from + '-' + l.edge.to}
                          />
                        </g>
                      ))}
                    </svg>
                    {g.lines.map((l, i) => {
                      const e = l.edge
                      const shared =
                        g.lines.findIndex((other) => other.sx === l.sx && other.sy === l.sy) !== i
                      const props = {
                        onMouseEnter: () => setPeek(l),
                        onMouseLeave: () => setPeek((prev) => (prev?.edge === e ? undefined : prev)),
                        onFocus: () => setPeek(l),
                        onBlur: () => setPeek(undefined),
                        onClick: () => follow(t.id, l),
                      }
                      const title =
                        graph.nodes[e.from].title +
                        '，' +
                        source(e) +
                        '，' +
                        e.action +
                        ' → ' +
                        graph.nodes[e.to].title
                      return (
                        <div
                          key={i}
                          className="uf-transition"
                          data-kind={l.kind}
                          style={{ '--uf-color': 'var(--uf-' + l.kind + ')' } as CSSProperties}
                        >
                          {!shared && !inspect && (
                            <Control
                              className={'uf-dot' + (e.key ? ' uf-key' : '')}
                              type="button"
                              aria-label={'觸發位置，' + title}
                              style={style(l.sx, l.sy)}
                              data-source={e.from + '-' + e.to}
                              {...props}
                              onClick={() => {
                                const area = scroll.current?.querySelector<HTMLImageElement>(
                                  '[data-task="' + t.id + '"] [data-step="' + e.from + '"] img',
                                )
                                if (!e.key && area) open({ area, id: e.from })
                                else follow(t.id, l)
                              }}
                            >
                              {e.key ? 'Esc' : null}
                            </Control>
                          )}
                          <Control
                            type="button"
                            className="uf-action"
                            aria-label={title}
                            style={style(l.lx, l.ly)}
                            data-route={e.from + '-' + e.to}
                            {...props}
                          >
                            {e.action}
                            {narrow ? (
                              l.dst.y > l.src.y ? (
                                <ArrowDown size={12} />
                              ) : (
                                <ArrowUp size={12} />
                              )
                            ) : l.kind === 'branch' ? (
                              <ArrowDown size={12} />
                            ) : null}
                          </Control>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )
            })}
        </div>
        <footer className="uf-foot">
          <span>
            <MousePointer2 size={14} />
            {inspect ? '點畫面裡的元件查規格 · 點標題放大' : '點畫面操作原型 · 開啟 Dev Mode 可直接選取元件'}
          </span>
          <span>
            <Move size={14} />
            拖動畫布 · 指向連線看操作位置
          </span>
        </footer>
        {detail && data && (
          <aside className="uf-detail" role="status" data-side={detail.sx > width * 0.42 ? 'left' : 'right'}>
            <div>
              <strong>{detail.edge.action}</strong>
              <ArrowRight size={14} />
              {graph.nodes[detail.edge.to].title}
              <Control
                type="button"
                aria-label="關閉操作說明"
                onClick={() => {
                  setPinned(undefined)
                  setPeek(undefined)
                }}
              >
                <X size={16} />
              </Control>
            </div>
            <div className="uf-source">
              {graph.nodes[detail.edge.from].title} · <b>{source(detail.edge)}</b>
            </div>
            {loupe && (
              <div
                className="uf-zoomshot"
                style={{
                  backgroundImage: 'url("' + img(loupe.from) + '")',
                  backgroundSize: data.width + 'px ' + data.height + 'px',
                  backgroundPosition:
                    'calc(50% - ' +
                    (loupe.x! + loupe.width! / 2 - data.width / 2) +
                    'px) calc(50% - ' +
                    (loupe.y! + loupe.height! / 2 - data.height / 2) +
                    'px)',
                }}
              >
                <i style={{ width: loupe.width! + 6, height: loupe.height! + 6 }} />
              </div>
            )}
            <p>{graph.nodes[detail.edge.to].detail}</p>
          </aside>
        )}
      </div>
      {inspect && !expanded && <div ref={lens} className="uf-lens" hidden aria-hidden="true" />}
      {visit && data && (
        <LiveFrame
          visit={visit}
          storyId={storyId}
          data={data}
          title={graph.nodes[visit.id].title}
          inspect={inspect}
          interactive={interactive}
          expanded={expanded}
          close={close}
          expand={expand}
        />
      )}
    </main>
  )
}
