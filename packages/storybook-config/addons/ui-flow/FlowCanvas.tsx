import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { ExternalLink, Workflow, Minus, Plus, Scan, ScanSearch, Undo2, ArrowDown, MessageSquareText } from 'lucide-react'
import { ButtonDivider, TruncatedText } from '@qijenchen/design-system'
import { Magnifier } from './Magnifier'
import { Waiting } from './Waiting'
import { Control, LiveFrame } from './LiveFrame'
import { useFlowFocus } from './focus'
import { recordedFrame } from './recorded'
import { playUrl } from './storyUrl'
import { pinned, useViewport } from './viewport'
import { NoteMark, ScreenInfo } from './NoteMarks'
import { openInspector, useCanvasMode, type Visit } from './inspect'
import type { Flow } from './replay'
import {
  hasNotes,
  hasReturnPaths,
  maxLabelScale,
  noteNumbers,
  scene,
  validMap,
  type Anchor,
  type MapData,
} from './scene'
import '@qijenchen/storybook-config/ui-flow.css'

type Props = {
  graph: Flow
  storyId: string
  status?: string
  initialMap?: Promise<MapData | null>
  /** The toolbar's theme and density, for a state opened in a tab of its own. */
  look?: string
}

export async function loadMap(base: string, signal?: AbortSignal): Promise<MapData | null> {
  try {
    const timeout = AbortSignal.timeout(8000)
    const response = await fetch(base + 'anchors.json', {
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      cache: 'no-cache',
    })
    if (!response.ok) return null
    const map: MapData = await response.json()
    return map.width && map.height && Array.isArray(map.edges) ? map : null
  } catch {
    return null
  }
}
// The graph is already in the CSF module. Preserve every native destination
// even if the capture service is slow, stale or offline.
// The room a canvas has in a 1440 window beside Storybook's list. Every plane is drawn for it.
const planeWidth = 1140
const pending: MapData = { width: 1440, height: 900, edges: [] }
type Wire = ReturnType<typeof scene>['lines'][number]

// Slugs can contain hyphens. Keep the old labels, but never parse them as a pair of IDs.
const edgeId = ({ from, to, action }: Anchor) => JSON.stringify([from, to, action])

function external(story: string, node: string, look?: string) {
  return {
    href: playUrl(location.href, story, node, look),
    target: '_blank',
    rel: 'noopener noreferrer',
  }
}
const style = (left: number, top: number, width?: number, height?: number): CSSProperties => ({
  left,
  top,
  width,
  height,
})

// Some readers work in a browser that runs on another machine and only sends pictures.
// Their own browser acts on a wheel before this page hears of it. With Ctrl held it
// enlarged the whole page over a canvas that does not scroll. A layer that still scrolls
// should keep the wheel here, so the canvas lies on one, this far from every side. It is
// pinned there: nobody sees that layer move.
const slack = 4000
// Go back to the middle in a pause, and at once before a side comes to its end.
const pause = 400
const reach = 2500
function useField() {
  const field = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = field.current!
    let timer: number | undefined
    const home = () => el.scrollTo({ left: slack, top: slack, behavior: 'instant' })
    const onScroll = () => {
      window.clearTimeout(timer)
      const off = Math.max(Math.abs(el.scrollLeft - slack), Math.abs(el.scrollTop - slack))
      if (off > reach) home()
      else if (off) timer = window.setTimeout(home, pause)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    // While hidden it cannot scroll. It would start over in the corner.
    const observer = new ResizeObserver(home)
    observer.observe(el)
    home()
    return () => {
      window.clearTimeout(timer)
      el.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [])
  return field
}

// Re-render only the zoom controls when the viewport scale changes.
function ZoomButtons({ view }: { view: ReturnType<typeof useViewport> }) {
  const output = useRef<HTMLSpanElement>(null)
  const [limits, setLimits] = useState({ min: true, max: false })
  useImperativeHandle(
    view.zoomBar,
    () => (value: number, min: boolean) => {
      if (output.current) output.current.textContent = Math.round(value * 100) + '%'
      const max = value >= 3.9999
      if (min !== limits.min || max !== limits.max) setLimits({ min, max })
    },
    [limits],
  )
  return (
    <div className="uf-zoom">
      <Control
        title="縮小（−）"
        aria-label="縮小"
        disabled={limits.min}
        onClick={() => {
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
          view.original()
        }}
      >
        <span ref={output} />
      </Control>
      <Control
        title="放大（＋）"
        aria-label="放大"
        disabled={limits.max}
        onClick={() => {
          view.zoom(1.25)
        }}
      >
        <Plus size={16} />
      </Control>
    </div>
  )
}

export function FlowCanvas({ graph, storyId, status, initialMap, look }: Props) {
  useFlowFocus()
  const label = status?.trim()
  const badge = label && !['原型', '流程', '檢閱規格'].includes(label) ? label : undefined
  const root = useRef<HTMLElement>(null)
  const [visit, show] = useState<Visit>()
  function open(next: Visit) {
    // Touch and a pointer already over the image can skip pointerenter.
    // Start the same verified request before committing the replay surface.
    if (data) void recordedFrame(storyId, next.id, data)
    setPicked('')
    const task = next.area.closest<HTMLElement>('[data-task]')?.dataset.task
    if (task) setActive(task)
    // shots.mjs hovers the last declared target before measuring the frame.
    let hoverSource: Visit['hoverSource']
    if (data) {
      for (const edge of data.edges) {
        if (edge.from !== next.id) continue
        const text = triggerFor(edge)?.hoverText
        if (text && edge.x != null && edge.y != null)
          hoverSource = {
            text,
            x: edge.x + (edge.width ?? 0) / 2,
            y: edge.y + (edge.height ?? 0) / 2,
          }
      }
    }
    show({ ...next, hoverSource, notes: notesOf(next.id, next.area) })
  }
  const close = useCallback(() => {
    show(undefined)
    setPicked('')
  }, [])
  const tasks = useMemo(() => graph.journeys.filter((j) => !j.branchOf), [graph])
  const [active, setActive] = useState(tasks[0].id)
  const [data, setData] = useState<MapData>()
  const layout = data ?? pending
  const [attempt, retry] = useState(0)
  const [fallback, showFallback] = useState(false)
  const [whole, setWhole] = useState(true)
  const [problem, setProblem] = useState('')
  const [returns, setReturns] = useState(false)
  const [magnify, setMagnify] = useState(true)
  const [picked, setPicked] = useState('')
  const view = useViewport(active)
  const { world, scroll } = view
  const field = useField()
  const inspect = useCanvasMode(root, open, close)
  const [noted, setNoted] = useState(true)
  const annotated = useMemo(() => hasNotes(graph), [graph])
  function notesOf(id: string, area?: HTMLImageElement | null): NonNullable<Visit['notes']> {
    const boxes = data?.notes?.[id] ?? []
    return boxes.map((box, i) => ({
      number: firstNote[id] + i,
      text: graph.nodes[id].notes![i].text,
      box,
      read: () => {
        const mark = area?.closest('.uf-plane')?.querySelector<HTMLElement>(`[data-of="${id}"] [data-note="${i + 1}"] .uf-pin`)
        if (area && mark) readNote(id, i, area, mark)
      },
    }))
  }
  // Same path as a click on the picture, but by name instead of by position.
  function readNote(id: string, index: number, area: HTMLImageElement | null | undefined, origin: HTMLElement) {
    const box = data?.notes?.[id]?.[index]
    if (!data || !box || !area) return
    openInspector()
    open({
      id,
      area,
      origin,
      point: {
        x: (box.x + box.width / 2) / data.width,
        y: (box.y + box.height / 2) / data.height,
        deep: false,
        box,
      },
    })
  }
  useLayoutEffect(() => {
    if (!inspect) return
    const frame = visit?.area.closest<HTMLElement>('[data-step]')
    if (!frame) return
    frame.dataset.inspected = 'true'
    return () => {
      delete frame.dataset.inspected
    }
  }, [visit, inspect])
  useLayoutEffect(() => {
    if (!inspect && visit) close()
  }, [inspect, visit, close])

  // One logical width for every frame, whatever the size of the canvas. A window or a
  // panel that changes size moves the camera, never the diagram.
  const columns = Math.min(
    3,
    Math.max(...tasks.map((t) => t.path.length - Math.max(0, t.path.indexOf(t.displayFrom ?? graph.start)))),
  )
  const baseWidth = Math.floor(
    Math.min(710, Math.max(260, (planeWidth - 84 - (columns - 1) * 110) / columns)),
  )
  // Looking at a link does not change the diagram.
  const scenes = useMemo(
    () => tasks.map((t) => scene(graph, layout, t, baseWidth, returns)),
    [graph, layout, tasks, baseWidth, returns],
  )
  const firstNote = useMemo(() => noteNumbers(graph, scenes), [graph, scenes])
  // A single plane, shared by the overview, focused journeys and inspection. Every task
  // has a row of its own, in the order of the tabs, and starts where its title starts.
  const track = Math.max(planeWidth, ...scenes.map((g) => g.width))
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
    const grace = window.setTimeout(() => showFallback(true), 350)
    void (attempt === 0 && initialMap ? initialMap : loadMap(prefix, ac.signal)).then((map) => {
      window.clearTimeout(grace)
      if (ac.signal.aborted) return
      if (validMap(graph, map)) {
        setData(map)
        setProblem('')
      } else {
        showFallback(true)
        setProblem('連線資料無法使用，仍可按標題後方的按鈕開啟原型。')
      }
    })
    return () => {
      ac.abort()
      window.clearTimeout(grace)
    }
  }, [prefix, initialMap, graph, attempt])
  function retryAssets() {
    if (visit) close()
    setProblem('')
    retry((n) => n + 1)
  }
  function all() {
    if (visit) close()
    setPicked('')
    view.all()
    setWhole(true)
  }
  function go(id: string, step?: string) {
    if (
      visit &&
      (!step || step !== visit.id || visit.area.closest<HTMLElement>('[data-task]')?.dataset.task !== id)
    )
      close()
    setWhole(false)
    setActive(id)
    setPicked(step ? id + '/' + step : '')
    const pane = scroll.current!
    const section = pane.querySelector<HTMLElement>('[data-task="' + id + '"]')!
    const frame = step ? section.querySelector<HTMLElement>('[data-step="' + step + '"]') : null
    view.jump(section, frame)
  }
  // Show one screen as large as the canvas allows, with its title above it.
  function focus(id: string, step: string) {
    if (visit && step !== visit.id) close()
    setPicked('')
    setWhole(false)
    setActive(id)
    const screen = scroll.current!.querySelector<HTMLElement>(`[data-task="${id}"] [data-step="${step}"]`)
    if (screen) view.focus(screen)
  }
  function onScroll() {
    const el = scroll.current!
    setWhole(view.isAll())
    clearTimeout(scrollTimer.current)
    scrollTimer.current = window.setTimeout(() => {
      if (!el.isConnected || el.dataset.animating) return
      setWhole(view.isAll())
      // On narrow screens the entire focused task may be shorter than
      // the scroll probe. Preserve its explicit selection until manual motion.
      if (view.isAll() || view.isFitted()) return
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
      let nearest = Infinity
      for (const section of Array.from(el.querySelectorAll<HTMLElement>('[data-task]'))) {
        const r = section.getBoundingClientRect()
        const x = pane.left + pane.width / 2
        const dist = Math.hypot(
          Math.max(0, r.left - x, x - r.right),
          Math.max(0, r.top - cutoff, cutoff - r.bottom),
        )
        if (dist < nearest) {
          current = section.dataset.task!
          nearest = dist
        }
      }
      setActive(current)
    }, 70)
  }
  useLayoutEffect(() => {
    const pane = scroll.current!
    pane.addEventListener('uf-viewend', onScroll)
    return () => pane.removeEventListener('uf-viewend', onScroll)
  })
  const latest = useRef({ go, focus, readNote })
  useLayoutEffect(() => {
    latest.current = { go, focus, readNote }
  })
  // Everything drawn from the graph. Inspecting an element changes none of it,
  // so a pick never walks every screen and wire again.
  const planes = useMemo(
    () =>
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
            style={{ width: track }}
          >
            <div className="uf-summary" style={{ width: track }}>
              <h2>
                <span>{String(ti + 1).padStart(2, '0')}</span>
                {t.title}
              </h2>
              <p>{t.goal}</p>
            </div>
            <div className="uf-plane" style={{ height: g.height, width: g.width }}>
              {g.frames.map((f, index) => {
                const opening = ti === 0 && index < columns
                const hash = data?.thumbs?.[f.id]
                const full = img(f.id)
                const thumb = hash ? prefix + f.id + '.thumb.webp?v=' + hash : undefined
                const state = graph.nodes[f.id]
                // From the title's own bottom up to the frame above it.
                const top = g.frames[0].y
                const above = g.frames.filter((o) => o.y < f.y && o.x < f.x + w && o.x + w > f.x)
                const room = f.y - Math.max(top, ...above.map((o) => o.y + h))
                return (
                  <article
                    aria-label={state.title}
                    key={f.id}
                    className="uf-frame"
                    data-step={f.id}
                    data-roomy={f.y > top || undefined}
                    data-picked={picked === t.id + '/' + f.id}
                    style={
                      {
                        ...style(f.x, f.y, w, h),
                        '--uf-room': room / maxLabelScale - 2 + 'px',
                      } as CSSProperties
                    }
                  >
                    <h3>
                      <Control
                        className="uf-title"
                        aria-label={state.title + '，放到最適合畫布的大小'}
                        title={state.title + ' · 放到最適合畫布的大小'}
                        onClick={() => latest.current.focus(t.id, f.id)}
                      >
                        <span>{f.number}</span>
                        <b>{state.title}</b>
                      </Control>
                      {annotated && <ScreenInfo title={state.title} detail={state.detail} />}
                      <a
                        className="uf-play"
                        {...external(storyId, f.id, look)}
                        draggable={false}
                        aria-label={state.title + '，在新分頁開啟原型'}
                        title="在新分頁開啟原型"
                      >
                        <ExternalLink size={14} aria-hidden />
                      </a>
                    </h3>
                    <button
                      className="uf-open"
                      type="button"
                      disabled={!data && !fallback}
                      aria-label={'檢閱規格，' + state.title}
                      aria-description={state.detail}
                    >
                      {(data || fallback) && (
                        <img
                          onPointerEnter={(e) => {
                            if (
                              data &&
                              !scroll.current?.dataset.animating &&
                              !e.buttons &&
                              e.pointerType === 'mouse'
                            )
                              void recordedFrame(storyId, f.id, layout)
                          }}
                          key={attempt}
                          data-full={full}
                          width={layout.width}
                          height={layout.height}
                          src={thumb ?? (data || fallback ? full : undefined)}
                          data-thumb={thumb}
                          alt=""
                          loading={thumb || opening ? 'eager' : 'lazy'}
                          decoding="async"
                          fetchPriority={opening ? 'high' : thumb ? 'auto' : 'low'}
                          draggable={false}
                          onError={(event) => {
                            const el = event.currentTarget
                            if (el.getAttribute('src') !== full && !el.dataset.failedFull) {
                              el.removeAttribute('data-thumb')
                              el.src = full
                              return
                            }
                            if (el.dataset.thumb && !el.dataset.failedFull) {
                              el.dataset.failedFull = 'true'
                              el.src = el.dataset.thumb
                            }
                            setProblem('部分預覽無法載入，可按標題後方的按鈕開啟原型。')
                          }}
                        />
                      )}
                    </button>
                    <i className="uf-edge" aria-hidden />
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
                  <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round" data-kind={l.kind}>
                    <path d={l.path} stroke="white" strokeOpacity=".92" data-halo="" />
                    <path
                      d={l.path}
                      stroke={'var(--uf-' + l.kind + ')'}
                      data-label={l.edge.action}
                      data-uf-edge={edgeId(l.edge)}
                      data-wire={l.edge.from + '-' + l.edge.to}
                    />
                  </g>
                ))}
                {/* Every arrow goes on top, or a wire on its way to a farther screen could cut
                    through it. */}
                {g.lines.map((l, i) => (
                  <g key={'end' + i} fill="none">
                    <path
                      d={l.end}
                      markerEnd={'url(#' + tag + l.kind + ')'}
                    />
                  </g>
                ))}
              </svg>
              {g.lines.map((l, i) => {
                const e = l.edge
                const shared = g.lines.findIndex((other) => other.sx === l.sx && other.sy === l.sy) !== i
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
                    {!shared && (
                      <span
                        className={'uf-dot' + (e.key ? ' uf-key' : '')}
                        aria-hidden="true"
                        style={pinned(l.sx, l.sy)}
                        data-uf-edge={edgeId(e)}
                        data-source={e.from + '-' + e.to}
                        data-uf-from={e.from}
                      >
                        {e.key ? source(e) : null}
                      </span>
                    )}
                    <Control
                      type="button"
                      className="uf-action"
                      onClick={() => latest.current.go(t.id, e.to)}
                      aria-label={title}
                      style={pinned(l.hang ?? l.lx, l.ly)}
                      data-hang={l.hang !== undefined || undefined}
                      data-uf-edge={edgeId(e)}
                      data-route={e.from + '-' + e.to}
                    >
                      {e.action}
                      {l.kind === 'branch' && <ArrowDown size={12} />}
                    </Control>
                  </div>
                )
              })}
              {g.frames
                .filter((f) => f.notes.length)
                .map((f) => (
                  <div key={f.id} className="uf-notes-of" data-of={f.id}>
                    {f.notes.map((place) => (
                      <NoteMark
                        key={place.index}
                        screen={graph.nodes[f.id].title}
                        note={notesOf(f.id)[place.index]}
                        place={place}
                        zoom={g.noteScale}
                        read={(origin) =>
                          latest.current.readNote(
                            f.id,
                            place.index,
                            origin
                              .closest('.uf-plane')
                              ?.querySelector<HTMLImageElement>(`[data-step="${f.id}"] .uf-open img`),
                            origin,
                          )
                        }
                      />
                    ))}
                  </div>
                ))}
            </div>
          </section>
        )
      }),
    [
      tasks,
      scenes,
      track,
      columns,
      graph,
      storyId,
      prefix,
      data,
      layout,
      fallback,
      attempt,
      picked,
      annotated,
      look,
    ],
  )
  return (
    <main className="uf-app" ref={root} lang="zh-Hant" data-inspect={inspect} data-notes={annotated && noted}>
      <div className="uf-map">
        <header className="uf-toolbar">
          <div className="uf-brand">
            <Workflow size={20} aria-hidden />
            <h1>
              <TruncatedText display="block" tooltip={badge ? `${graph.title} · ${badge}` : graph.title}>
                {graph.title}
                {badge && <span className="uf-badge">{badge}</span>}
              </TruncatedText>
            </h1>
          </div>
          <nav aria-label="使用者任務">
            <Control type="button" aria-pressed={whole} onClick={all}>
              全圖
            </Control>
            {tasks.map((t) => (
              <Control
                key={t.id}
                type="button"
                aria-pressed={!whole && active === t.id}
                onClick={() => go(t.id)}
              >
                {t.title}
              </Control>
            ))}
          </nav>
          <div className="uf-bar">
            {hasReturnPaths(graph) && (
              <>
                <Control
                  aria-label="返回線"
                  title="顯示取消和返回路徑"
                  aria-pressed={returns}
                  onClick={() => setReturns(!returns)}
                >
                  <Undo2 size={16} />
                  <span className="uf-return-label">返回線</span>
                </Control>
                <ButtonDivider className="uf-separate" />
              </>
            )}
            {annotated && (
              <Control
                className="uf-notes"
                aria-label="備註"
                title="顯示備註 · 點備註可檢閱它說明的元素"
                aria-pressed={noted}
                onClick={() => setNoted(!noted)}
              >
                <MessageSquareText size={16} aria-hidden />
                <span className="uf-return-label">備註</span>
              </Control>
            )}
            {inspect && (
              <Control
                className="uf-magnify"
                aria-label="放大鏡"
                aria-pressed={magnify}
                title="放大鏡 · 在縮小的畫面上移動游標或按住手指，右下角會顯示原尺寸"
                onClick={() => setMagnify((on) => !on)}
              >
                <ScanSearch size={16} aria-hidden />
              </Control>
            )}
            <ZoomButtons view={view} />
            <Control
              aria-label="適合視窗"
              title="將目前流程放入視窗（1）"
              onClick={() => {
                view.fit()
              }}
            >
              <Scan size={16} />
            </Control>
          </div>
        </header>
        {problem && (
          <div className="uf-alert" role="alert">
            {problem}
            <Control onClick={retryAssets}>重新載入</Control>
          </div>
        )}
        <div ref={field} className="uf-field" tabIndex={-1}>
          <div
            ref={scroll}
            className="uf-scroll"
            tabIndex={0}
            role="region"
            aria-label="功能流程畫布"
            onScroll={onScroll}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setPicked('')
            }}
            onClick={(e) => {
              if (!(e.target as Element).closest('button, a')) setPicked('')
            }}
          >
            <div className="uf-extent">
              <div
                ref={world}
                className="uf-world"
                data-plane-width={track}
                data-base={baseWidth / layout.width}
                data-note-scale={scenes[0]?.noteScale}
                style={{ width: planeWidth, '--uf-start': scenes[0]?.start + 'px' } as CSSProperties}
              >
                {planes}
              </div>
            </div>
          </div>
          <i className="uf-ring" aria-hidden />
          {!problem && !visit && <Waiting key={attempt} world={world} mapped={!!data} retry={retryAssets} />}
        </div>
      </div>
      {inspect && magnify && <Magnifier scroll={scroll} data={layout} />}
      {inspect && visit && (
        <LiveFrame
          key={visit.id}
          visit={visit}
          storyId={storyId}
          data={layout}
          title={graph.nodes[visit.id].title}
          close={close}
        />
      )}
    </main>
  )
}
