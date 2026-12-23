import { setDocumentTheme } from '@qijenchen/design-system'
import type { ComponentType } from 'react'
import type { StoryObj } from '@storybook/react-vite'
import { useFlowFocus } from './focus'
import { FlowCanvas, loadMap } from './FlowCanvas'
import { replayFailed, signalReady, usePrototypeGuard } from './inspect'
import { checkpointRoots, pathTo, replay, type Flow } from './replay'

export type { Flow, FlowNote } from './replay'
export { defineUiFlow } from './definition'

export type UiFlowOptions = {
  graph: Flow
  steps: (doc: Document) => Parameters<typeof replay>[2]
  status?: string
  /** @deprecated The canvas no longer runs the product in the background. */
  warmup?: readonly string[]
  /** Optional fast entry for local, deterministic prototypes in a standalone tab. */
  checkpoint?: {
    roots: readonly string[]
    load: (root: string) => Promise<ComponentType>
    locate: (doc: Document, root: string) => HTMLElement | Promise<HTMLElement>
    enter: (doc: Document, target: string, root: string) => Promise<HTMLElement>
  }
} & (
  | { prototype: ComponentType; loadPrototype?: never }
  | { prototype?: never; loadPrototype: () => Promise<ComponentType> }
)

function Prototype({ App }: { App: ComponentType }) {
  useFlowFocus()
  usePrototypeGuard()
  return <App />
}

// Cover transient intermediate states, including portals. Only block real input:
// Storybook still needs to run the product's declared steps to reach the target.
function opening(title: string, signal: AbortSignal) {
  const status = document.createElement('div')
  status.className = 'uf-opening'
  status.setAttribute('role', 'status')
  // Steps prove that a screen was reached by reading the page. Keep this title
  // out of their sight, or the cover itself passes for the product's own words.
  status.attachShadow({ mode: 'open' }).textContent = '正在開啟「' + title + '」…'
  document.body.append(status)
  const stop = new AbortController()
  const close = () => {
    document.getElementById('uf-launch')?.remove()
    stop.abort()
    status.remove()
  }
  signal.addEventListener('abort', close, { once: true, signal: stop.signal })
  for (const name of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup', 'beforeinput']) {
    window.addEventListener(
      name,
      (event) => {
        if (
          !event.isTrusted ||
          (event instanceof KeyboardEvent && (event.ctrlKey || event.metaKey || event.altKey))
        )
          return
        event.preventDefault()
        event.stopImmediatePropagation()
      },
      { capture: true, signal: stop.signal },
    )
  }
  return close
}

// Storybook can leave a failed play function on its last intermediate screen.
// Bound both the loader and the play phase. Never let a late result mark it ready.
async function timedEntry<T>(signal: AbortSignal, run: (active: AbortSignal) => Promise<T>) {
  const timeout = new AbortController()
  const active = AbortSignal.any([signal, timeout.signal])
  active.throwIfAborted()
  let timer: number | undefined
  const limit = new Promise<never>((_, reject) => {
    active.addEventListener('abort', () => reject(active.reason), { once: true })
    timer = window.setTimeout(() => timeout.abort(Error('開啟原型逾時')), 18000)
  })
  try {
    return await Promise.race([run(active), limit])
  } finally {
    window.clearTimeout(timer)
    timeout.abort()
  }
}

function entryFailed(signal: AbortSignal) {
  document.getElementById('uf-launch')?.remove()
  const dialog = document.createElement('dialog')
  const label = '無法開啟指定畫面'
  dialog.style.pointerEvents = 'auto'
  dialog.setAttribute('aria-label', label)
  dialog.textContent = label + '。'
  const link = document.createElement('a')
  link.textContent = '重新開啟'
  link.href = location.href
  dialog.append(link)
  dialog.addEventListener('cancel', (event) => event.preventDefault())
  signal.addEventListener('abort', () => dialog.remove(), { once: true })
  document.body.append(dialog)
  dialog.showModal()
}

/** One CSF story per feature. The app owns the states and the operations that reach them. */
export function createUiFlow(options: UiFlowOptions): StoryObj<{ node: string }> {
  const { graph, prototype, loadPrototype, steps, status, checkpoint } = options
  const roots = checkpoint && checkpointRoots(graph, checkpoint.roots)
  // Storybook runs loaders again when a toolbar setting changes. Keep both
  // the running app and the map stable until this story is unmounted.
  const maps = new WeakMap<AbortSignal, ReturnType<typeof loadMap>>()
  const apps = new WeakMap<AbortSignal, Promise<ComponentType>>()
  const frame = typeof window === 'undefined' ? null : window.frameElement
  const destination =
    typeof window !== 'undefined' && (window === window.top || frame?.id === 'storybook-preview-iframe')
      ? new URLSearchParams(location.search).get('uf')
      : null
  const standalone = destination === 'play' || destination === 'replay'
  const interactive =
    standalone || frame?.id === 'storybook-preview-iframe' || frame?.hasAttribute('data-uf-node')
  function retry() {
    // An opt-in shortcut may fail after mutating the app. Start the normal
    // replay in a clean document once, with no duplicate history entry.
    const owner = frame?.id === 'storybook-preview-iframe' ? window.parent : window
    const url = new URL(owner.location.href)
    url.searchParams.set('uf', 'replay')
    owner.location.replace(url.href)
  }
  return {
    name: graph.title,
    // useFlowFocus manages the cue for captures and every replay path.
    // Never blur the input or the target of a pending keyboard step.
    parameters: { layout: 'fullscreen', demoFocus: 'keep' },
    args: { node: 'overview' },
    argTypes: { node: { control: false, table: { disable: true } } },
    // Keep automatic scans for canonical captures and audits. The manager
    // runs them from the Accessibility panel, outside interaction timing.
    globals: interactive ? { a11y: { manual: true } } : {},
    loaders: [
      async ({ args, id, abortSignal, globals, parameters }) => {
        // Read the story's actual graph before it has any generated assets.
        // The build probe never mounts the canvas or starts speculative replays.
        if (args.node === 'overview' && standalone) document.getElementById('uf-launch')?.remove()
        if (args.node === 'overview' && (window as Window & { __ufReadGraph?: boolean }).__ufReadGraph)
          return { definition: JSON.stringify({ id, graph }) }
        if (args.node !== 'overview') {
          if (!Object.hasOwn(graph.nodes, args.node)) {
            if (standalone) document.getElementById('uf-launch')?.remove()
            throw Error('流程節點不存在')
          }
          const title = graph.nodes[args.node].title
          if (standalone) {
            // From here on timedEntry bounds each step and reports a failure.
            const launch = document.getElementById('uf-launch')
            if (launch) launch.dataset.owned = ''
            document.getElementById('uf-stalled')?.remove()
            if (!parameters.themes?.disable) setDocumentTheme(globals.theme ?? 'light')
            document.documentElement.setAttribute('data-density', globals.density ?? 'md')
          }
          if (standalone) document.title = title + ' · ' + graph.title
          const direct = destination === 'play' ? checkpoint : undefined
          const start =
            direct &&
            roots &&
            pathTo(graph, args.node)
              .reverse()
              .find((key) => roots.has(key))
          const load = direct && start ? () => direct.load(start) : loadPrototype
          try {
            const app = apps.get(abortSignal) ?? load?.()
            if (app) apps.set(abortSignal, app)
            return {
              flowApp: standalone && app ? await timedEntry(abortSignal, () => app) : await app,
              start,
            }
          } catch (error) {
            apps.delete(abortSignal)
            if (direct && !abortSignal.aborted) retry()
            else if (standalone && !abortSignal.aborted) entryFailed(abortSignal)
            if (!abortSignal.aborted) frame?.dispatchEvent(new Event(replayFailed))
            throw error
          }
        }
        // Fetch coordinates alongside the renderer. Let the real images
        // own their requests even in a preview with HTTP caching disabled.
        let map = maps.get(abortSignal)
        if (!map) {
          map = loadMap('./ui-flow/' + id + '/', abortSignal)
          maps.set(abortSignal, map)
        }
        return { flowMap: map }
      },
    ],
    render: ({ node }, { id, loaded }) =>
      loaded?.definition ? (
        <pre data-uf-definition>{loaded.definition}</pre>
      ) : node === 'overview' ? (
        <FlowCanvas graph={graph} storyId={id} status={status} initialMap={loaded?.flowMap} />
      ) : (
        <Prototype key={node} App={loaded.flowApp ?? prototype} />
      ),
    play: async ({ id, args, canvasElement, loaded, abortSignal }) => {
      const { node } = args
      if (node === 'overview') return
      // Only the local capture tool requests this chunk.
      const recorder = window as Window & {
        __ufRecording?: boolean
        __ufCapture?: () => unknown
        __ufDefinition?: { id: string; graph: Flow; actions: string[] }
      }
      if (recorder.__ufRecording) recorder.__ufCapture = (await import('./capture')).capture
      const close = standalone ? opening(graph.nodes[node].title, abortSignal) : undefined
      const enter = async (active: AbortSignal) => {
        if (standalone) document.title = graph.nodes[node].title + ' · ' + graph.title
        if (loaded.start && checkpoint) {
          const doc = canvasElement.ownerDocument
          const start = loaded.start
          doc.documentElement.toggleAttribute(
            'data-uf-keyboard-demo',
            graph.nodes[node].keyboardDemo === true,
          )
          const root = await checkpoint.locate(doc, start)
          if (active.aborted || !canvasElement.isConnected) return
          const element = node === start ? root : await checkpoint.enter(doc, node, start)
          if (active.aborted || !canvasElement.isConnected) return
          if (!element?.isConnected || element.ownerDocument !== doc) throw Error('狀態未就緒 ' + node)
          element.dataset.flowReady = node
          return
        }
        const actions = steps(canvasElement.ownerDocument)
        if (recorder.__ufRecording)
          recorder.__ufDefinition = {
            id,
            graph,
            actions: Object.keys(actions),
          }
        await replay(graph, node, actions, canvasElement, active)
        if (!active.aborted && canvasElement.isConnected) signalReady(node)
      }
      try {
        if (standalone) await timedEntry(abortSignal, enter)
        else await enter(abortSignal)
      } catch (error) {
        if (loaded.start && !abortSignal.aborted && canvasElement.isConnected) {
          retry()
          return
        }
        if (abortSignal.aborted || !canvasElement.isConnected) return
        if (standalone) entryFailed(abortSignal)
        frame?.dispatchEvent(new Event(replayFailed))
        throw error
      } finally {
        close?.()
      }
    },
  }
}
