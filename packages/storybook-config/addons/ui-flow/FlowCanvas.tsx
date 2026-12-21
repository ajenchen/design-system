import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as PE,
} from 'react'
import {
  Play,
  Crosshair,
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
  Hand,
} from 'lucide-react'
import { Control, LiveFrame } from './LiveFrame'
import { useFlowFocus } from './focus'
import { recordedFrame } from './recorded'
import { useWarmup, startFor, type Starts } from './warmup'
import { useViewport } from './viewport'
import { useCanvasMode, type Visit } from './inspect'
import { pathTo, type Flow } from './replay'
import { scene, type MapData } from './scene'
import '@qijenchen/storybook-config/ui-flow.css'

type Props = {
  warmup?: Starts | readonly string[]
  graph: Flow
  storyId: string
  status?: string
  initialMap?: Promise<MapData | null>
}

export async function loadMap(base: string, signal?: AbortSignal): Promise<MapData | null> {
  try {
    const response = await fetch(base + 'anchors.json', { signal, cache: 'no-cache' })
    if (!response.ok) return null
    const map: MapData = await response.json()
    return map.width && map.height && Array.isArray(map.edges) ? map : null
  } catch {
    return null
  }
}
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

// Re-render only the zoom controls when the viewport scale changes.
function ZoomButtons({ view, quiet }: { view: ReturnType<typeof useViewport>; quiet: () => void }) {
  const [ratio, setRatio] = useState(0)
  useImperativeHandle(view.zoomBar, () => setRatio, [])
  return (
    <div className="uf-zoom">
      <Control
        title="縮小（−）"
        aria-label="縮小"
        disabled={ratio <= 0.06001}
        onClick={() => {
          quiet()
          view.zoom(0.8)
        }}
      >
        <Minus size={16} />
      </Control>
      <Control
        title="原尺寸（0）"
        className="uf-pct"
        aria-label="原尺寸"
        onClick={() => {
          quiet()
          view.original()
        }}
      >
        {Math.round(ratio * 100)}%
      </Control>
      <Control
        title="放大（＋）"
        aria-label="放大"
        disabled={ratio >= 3.9999}
        onClick={() => {
          quiet()
          view.zoom(1.25)
        }}
      >
        <Plus size={16} />
      </Control>
    </div>
  )
}

export function FlowCanvas({ graph, storyId, status = '原型', initialMap, warmup }: Props) {
  useFlowFocus()
  const root = useRef<HTMLElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const [visit, show] = useState<Visit>()
  const [saved, save] = useState<Visit>()
  const [expanded, expand] = useState(false)
  const [interactive, setInteractive] = useState(false)
  function hideLens() {
    if (lens.current && !lens.current.hidden) lens.current.hidden = true
  }
  function magnify(e: PE<HTMLImageElement>) {
    const el = lens.current
    const pic = e.currentTarget
    if (
      !el ||
      !data ||
      !inspect ||
      scroll.current?.dataset.animating ||
      visit?.area === e.currentTarget ||
      e.pointerType !== 'mouse' ||
      e.buttons ||
      ratio.current > 0.74
    )
      return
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
    // Touch and a pointer already over the image can skip pointerenter.
    // Start the same verified request before committing the replay surface.
    if (inspect && next.point && data) void recordedFrame(storyId, next.id, data)
    setPeek(undefined)
    setPinned(undefined)
    setPicked('')
    const task = next.area.closest<HTMLElement>('[data-task]')?.dataset.task
    if (task) setActive(task)
    if (interactive && visit) save(visit)
    const [first] = warm
    let plan: Visit['plan']
    if (warmup && 'roots' in warmup && !inspect) {
      const start = startFor(graph, warmup.roots, next.id)
      // Any checkpoint can enter any target. Never wait for a closer root
      // that is still booting when another one can already accept the click.
      const ready = warm.filter((v) =>
        root.current?.querySelector('[data-ready=true] iframe[data-uf-warm="' + CSS.escape(v.id) + '"]'),
      )
      const prefer = (entries: Visit[]) => entries.find((v) => v.id === start) ?? entries[0]
      plan = (prefer(ready) ?? prefer(warm))?.plan ?? { start, key: 0, direct: true }
    } else if (first && pathTo(graph, next.id).includes(first.id)) plan = first.plan
    // shots.mjs hovers the last declared target before measuring the frame.
    let hoverSource: Visit['hoverSource']
    if (inspect && data) {
      for (const edge of data.edges) {
        if (edge.from !== next.id) continue
        const text = triggerFor(edge)?.hoverText
        if (text && edge.x != null && edge.y != null)
          hoverSource = { text, x: edge.x + (edge.width ?? 0) / 2, y: edge.y + (edge.height ?? 0) / 2 }
      }
    }
    // Transfer the prepared frame by key in this commit. Neither its
    // activation nor clearing the old pool needs a second diagram render.
    if (warm.length) discard()
    show({ ...next, plan, hoverSource })
    setInteractive(!inspect)
    expand(!next.point)
  }
  const resume = useCallback(
    (full = true) => {
      if (!saved) return
      show(saved)
      save(undefined)
      setInteractive(true)
      expand(full)
    },
    [saved],
  )
  const focusAfterClose = useRef<Visit | undefined>(undefined)
  const close = useCallback(() => {
    focusAfterClose.current = visit
    if (saved) resume(false)
    else {
      show(undefined)
      expand(false)
      setInteractive(false)
    }
  }, [visit, saved, resume])
  const tasks = useMemo(() => graph.journeys.filter((j) => !j.branchOf), [graph])
  const [active, setActive] = useState(tasks[0].id)
  const [data, setData] = useState<MapData>()
  const [problem, setProblem] = useState('')
  const [returns, setReturns] = useState(false)
  const [pinned, setPinned] = useState<Wire>()
  const [peek, setPeek] = useState<Wire>()
  const [picked, setPicked] = useState('')
  function quiet() {
    hideLens()
    if (peek) setPeek(undefined)
    if (pinned) setPinned(undefined)
  }
  const view = useViewport(active, quiet)
  const { world, scroll, width, ratio } = view
  // The nested prototype can request exit outside a React event. Wait for
  // React to remove inert and for the host iframe to unmount before focusing.
  useLayoutEffect(() => {
    const from = focusAfterClose.current
    if (expanded || !from) return
    focusAfterClose.current = undefined
    const origin = from.origin?.isConnected ? from.origin : from.area.closest('a')
    const target = origin?.isConnected ? origin : scroll.current
    target?.focus({ preventScroll: true })
  }, [expanded, visit, scroll])
  const mode = useCanvasMode(root, open)
  const inspect = mode !== 'off'
  useLayoutEffect(() => {
    if (!inspect || expanded) return
    const frame = visit?.area.closest<HTMLElement>('[data-step]')
    if (!frame) return
    frame.dataset.inspected = 'true'
    return () => {
      delete frame.dataset.inspected
    }
  }, [visit, inspect, expanded])
  const [warm, discard] = useWarmup(
    scroll,
    graph,
    data && width && !inspect && !visit && !problem ? warmup : undefined,
  )
  const frames = saved ? [saved] : visit ? [visit] : warm
  useLayoutEffect(() => {
    if (inspect || !visit) return
    // Keep an interactive visit alive across Dev Mode and layout changes.
    // A canvas-only selection has no session to resume.
    if (saved) resume()
    else if (expanded) setInteractive(true)
    else if (interactive) expand(true)
    else close()
  }, [inspect, visit, expanded, interactive, saved, resume, close])

  // One logical width for every frame; changing magnification never reflows the graph.
  const narrow = width < 875
  const columns = narrow
    ? 1
    : Math.min(
        width < 1270 ? 3 : 4,
        Math.max(
          ...tasks.map((t) => t.path.length - Math.max(0, t.path.indexOf(t.displayFrom ?? graph.start))),
        ),
      )
  const baseWidth = Math.floor(
    Math.min(710, Math.max(narrow ? 218 : 214, (width - (narrow ? 38 : 84) - (columns - 1) * 110) / columns)),
  )
  // Preparing a prototype or hovering a link does not change the diagram.
  const scenes = useMemo(
    () => (data && width ? tasks.map((t) => scene(graph, data, t, baseWidth, narrow, returns)) : []),
    [graph, data, width, tasks, baseWidth, narrow, returns],
  )
  function triggerFor(edge: Wire['edge']) {
    const destination = graph.nodes[edge.to]
    const trigger =
      destination.from === edge.from && destination.action === edge.action
        ? destination.trigger
        : graph.links.find((l) => l.from === edge.from && l.to === edge.to && l.action === edge.action)
            ?.trigger
    return trigger
  }
  function source(edge: Wire['edge']) {
    const trigger = triggerFor(edge)
    return trigger?.name ?? trigger?.key ?? edge.action
  }
  const prefix = './ui-flow/' + storyId + '/'
  const img = (id: string) => {
    const hash = data?.images?.[id]
    return prefix + id + '.png' + (hash && /^[a-f0-9]{64}$/.test(hash) ? '?v=' + hash : '')
  }
  const scrollTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(scrollTimer.current), [])
  useEffect(() => {
    const ac = new AbortController()
    void (initialMap ?? loadMap(prefix, ac.signal)).then((map) => {
      if (ac.signal.aborted) return
      if (map) setData(map)
      else setProblem('需重新量測原型的觸發位置。')
    })
    return () => ac.abort()
  }, [prefix, initialMap])
  function go(id: string, step?: string) {
    setPeek(undefined)
    setPinned(undefined)
    if (
      visit &&
      !expanded &&
      !interactive &&
      (!step || step !== visit.id || visit.area.closest<HTMLElement>('[data-task]')?.dataset.task !== id)
    )
      close()
    setActive(id)
    setPicked(step ? id + '/' + step : '')
    hideLens()
    const pane = scroll.current!
    const section = pane.querySelector<HTMLElement>('[data-task="' + id + '"]')!
    const frame = step ? section.querySelector<HTMLElement>('[data-step="' + step + '"]') : null
    view.jump(section, frame)
  }
  function onScroll() {
    hideLens()
    setPeek(undefined)
    const el = scroll.current!
    clearTimeout(scrollTimer.current)
    scrollTimer.current = window.setTimeout(() => {
      if (!el.isConnected || el.dataset.animating) return
      let current = tasks[0].id
      const pane = el.getBoundingClientRect()
      // Following a wire centers the destination, often leaving part of
      // the previous task above it. Keep Fit scoped to the visible target.
      const target = el.querySelector<HTMLElement>('[data-step][data-picked="true"],[data-inspected="true"]')
      if (target) {
        const r = target.getBoundingClientRect()
        const task = target.closest<HTMLElement>('[data-task]')?.dataset.task
        if (task && r.bottom > pane.top && r.top < pane.bottom && r.right > pane.left && r.left < pane.right)
          return setActive(task)
      }
      const cutoff = pane.top + Math.min(90, el.clientHeight * 0.18)
      for (const section of Array.from(el.querySelectorAll<HTMLElement>('[data-task]'))) {
        if (section.getBoundingClientRect().top <= cutoff) current = section.dataset.task!
      }
      setActive(current)
    }, 70)
  }
  useLayoutEffect(() => {
    const pane = scroll.current!
    pane.addEventListener('uf-viewend', onScroll)
    return () => pane.removeEventListener('uf-viewend', onScroll)
  })
  const [side, setSide] = useState<'left' | 'right'>('right')
  function preview(line: Wire, clientX: number) {
    const pane = scroll.current!
    if (pane.dataset.animating || pane.dataset.moving) return
    const box = pane.getBoundingClientRect()
    setSide(clientX > box.left + box.width / 2 ? 'left' : 'right')
    setPeek(line)
  }
  function follow(id: string, line: Wire) {
    go(id, line.edge.to)
    setPinned(line)
    setPeek(line)
  }
  const detail = peek ?? pinned
  const loupe = detail && data && !detail.edge.key ? detail.edge : null
  return (
    <main
      className="uf-app"
      ref={root}
      lang="zh-Hant"
      data-uf-warmup={warmup && ('roots' in warmup || warmup.includes(graph.start))}
      data-inspect={inspect}
      data-focus={expanded}
    >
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
            <span className="uf-badge">{inspect ? '檢閱規格' : status === '原型' ? '流程' : status}</span>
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
            <ZoomButtons view={view} quiet={quiet} />
            <Control
              aria-label="適合視窗"
              title="將目前流程放入視窗（1）"
              onClick={() => {
                quiet()
                view.fit()
              }}
            >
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
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setPeek(undefined)
              setPinned(undefined)
              setPicked('')
            }
          }}
        >
          {problem && (
            <div className="uf-alert" role="alert">
              {problem}
            </div>
          )}
          <div className="uf-extent">
            <div
              ref={world}
              className="uf-world"
              data-base={data ? baseWidth / data.width : 1}
              style={{ width }}
            >
              {data &&
                !!width &&
                tasks.map((t, ti) => {
                  const g = scenes[ti]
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
                        {g.frames.map((f, index) => {
                          const opening = ti === 0 && index < columns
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
                                  open({
                                    id: f.id,
                                    area: e.currentTarget.querySelector('img')!,
                                    origin: e.currentTarget,
                                  })
                                }}
                                aria-label={state.title + (inspect ? '，放大檢閱' : '，進入互動原型')}
                                title={state.detail}
                              >
                                <h3>
                                  <span>{f.number}</span>
                                  {state.title}
                                  {inspect ? <Crosshair size={14} /> : <Play size={13} />}
                                  <small>{inspect ? '放大檢閱' : '進入原型'}</small>
                                </h3>
                                <img
                                  onPointerEnter={(e) => {
                                    if (
                                      inspect &&
                                      !scroll.current?.dataset.animating &&
                                      !e.buttons &&
                                      e.pointerType === 'mouse'
                                    )
                                      void recordedFrame(storyId, f.id, data)
                                  }}
                                  onPointerMove={magnify}
                                  onPointerLeave={hideLens}
                                  src={img(f.id)}
                                  alt=""
                                  loading={opening ? 'eager' : 'lazy'}
                                  fetchPriority={opening ? 'high' : 'low'}
                                  draggable={false}
                                  onError={() => setProblem('有畫面未產生，請重新執行原型取景。')}
                                />
                              </a>
                            </article>
                          )
                        })}
                        <svg className="uf-wires" width={g.width} height={g.height} aria-hidden>
                          <defs>
                            {Array.from(new Set(g.lines.map((l) => l.kind))).map((kind) => (
                              <marker
                                key={kind}
                                id={tag + kind}
                                markerUnits="userSpaceOnUse"
                                viewBox="0 0 12 12"
                                markerWidth={12}
                                markerHeight={12}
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
                              <path
                                vectorEffect="non-scaling-stroke"
                                d={l.path}
                                stroke="white"
                                strokeOpacity=".92"
                                strokeWidth="5"
                              />
                              <path
                                d={l.path}
                                stroke={'var(--uf-' + l.kind + ')'}
                                vectorEffect="non-scaling-stroke"
                                strokeDasharray={l.kind === 'return' ? '5 4' : undefined}
                                strokeWidth={detail?.edge === l.edge ? 3.5 : 2.2}
                                markerEnd={'url(#' + tag + l.kind + ')'}
                                data-label={l.edge.action}
                                style={{
                                  pointerEvents: 'stroke',
                                  cursor: 'pointer',
                                }}
                                onMouseEnter={(event) => preview(l, event.clientX)}
                                onMouseLeave={() =>
                                  setPeek((prev) => (prev?.edge === l.edge ? undefined : prev))
                                }
                                onClick={(event) => {
                                  // The wire is drawn over the recorded screen. That portion
                                  // shares the same entry action as the rest of the screen.
                                  const screen = document
                                    .elementsFromPoint(event.clientX, event.clientY)
                                    .find((el) => el instanceof HTMLImageElement && el.closest('.uf-frame'))
                                  if (screen) screen.closest('a')?.click()
                                  else follow(t.id, l)
                                }}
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
                            onMouseEnter: (event: { clientX: number }) => preview(l, event.clientX),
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
                              style={
                                {
                                  '--uf-color': 'var(--uf-' + l.kind + ')',
                                } as CSSProperties
                              }
                            >
                              {!shared && !inspect && (
                                <Control
                                  className={'uf-dot' + (e.key ? ' uf-key' : '')}
                                  type="button"
                                  aria-label={'觸發位置，' + title}
                                  style={style(l.sx, l.sy)}
                                  data-uf-from={e.key ? undefined : e.from}
                                  data-source={e.from + '-' + e.to}
                                  {...props}
                                  onClick={() => {
                                    const area = scroll.current?.querySelector<HTMLImageElement>(
                                      '[data-task="' + t.id + '"] [data-step="' + e.from + '"] img',
                                    )
                                    if (!e.key && area)
                                      open({
                                        area,
                                        id: e.from,
                                        origin:
                                          area
                                            .closest('section')
                                            ?.querySelector<HTMLElement>(
                                              '[data-source="' + e.from + '-' + e.to + '"]',
                                            ) ?? undefined,
                                      })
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
          </div>
        </div>
        <footer className="uf-foot">
          <span>
            {inspect ? <Crosshair size={15} /> : <MousePointer2 size={15} />}
            {inspect ? '點選後移到另一元件量距，點標題放大檢閱' : '點畫面進入原型，開啟 Dev Mode 查規格'}
          </span>
          <span>
            <Hand size={14} /> 拖曳或滾輪平移
            <kbd>Ctrl / ⌘</kbd> + 滾輪依游標縮放
          </span>
        </footer>
        {detail && data && (
          <aside
            className="uf-detail"
            role="status"
            data-side={peek ? side : detail.sx > width * 0.42 ? 'left' : 'right'}
            data-pinned={!!pinned}
          >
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
      {data &&
        frames.map((front) => (
          <LiveFrame
            key={front.plan?.key ?? 'direct'}
            visit={front}
            warming={!visit}
            discard={() => discard(front)}
            storyId={storyId}
            data={data}
            title={graph.nodes[front.id].title}
            inspect={inspect}
            interactive={!!saved || interactive}
            expanded={!saved && expanded}
            paused={!!saved || !visit}
            close={close}
            expand={expand}
          />
        ))}
      {saved && visit && data && (
        <LiveFrame
          visit={visit}
          storyId={storyId}
          data={data}
          title={graph.nodes[visit.id].title}
          inspect={inspect}
          interactive={false}
          expanded={expanded}
          close={close}
          expand={expand}
          onResume={() => resume()}
        />
      )}
    </main>
  )
}
