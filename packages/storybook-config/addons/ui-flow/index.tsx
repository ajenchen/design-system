import { startTransition, useEffect, useLayoutEffect, useState, type ComponentType } from 'react'
import type { StoryObj } from '@storybook/react-vite'
import { useFlowFocus } from './focus'
import { FlowCanvas, loadMap } from './FlowCanvas'
import { replayFailed, signalReady, usePrototypeGuard } from './inspect'
import { replay, warmupSteps, type Flow } from './replay'

export type { Flow } from './replay'
export { defineUiFlow } from './definition'

export type UiFlowOptions = {
  graph: Flow
  steps: (doc: Document) => Parameters<typeof replay>[2]
  status?: string
  /** Only for local, deterministic prototypes whose replays have no external effects. */
  warmup?: readonly string[]
  /** Local entry points shared by all targets. enter runs only on activation. */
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

// Yield between React render units during speculative work. Storybook
// normally calls play immediately after render, so even synchronous steps
// must wait until React has committed the product, not just this wrapper.
function deferredMount(signal: AbortSignal) {
  let mounted!: () => void
  const ready = new Promise<void>((resolve) => {
    mounted = resolve
  })
  signal.addEventListener('abort', mounted, { once: true })
  return { ready, mounted }
}

function Prototype({ App, mount }: { App: ComponentType; mount?: ReturnType<typeof deferredMount> }) {
  useFlowFocus()
  usePrototypeGuard()
  const [show, setShow] = useState(!mount)
  useEffect(() => {
    if (!show) startTransition(() => setShow(true))
  }, [show])
  useLayoutEffect(() => {
    if (show) mount?.mounted()
  }, [mount, show])
  return show ? <App /> : null
}

/** One CSF story per feature. The app owns the states and the operations that reach them. */
export function createUiFlow(options: UiFlowOptions): StoryObj<{ node: string }> {
  const { graph, prototype, loadPrototype, steps, status, checkpoint } = options
  const warmup = warmupSteps(options.warmup)
  if (options.warmup !== undefined && !warmup) {
    console.warn('UI Flow: warmup 必須是節點 ID 字串陣列，已停用背景預備。')
  }
  if (
    checkpoint &&
    (options.warmup !== undefined ||
      !warmupSteps(checkpoint.roots) ||
      !checkpoint.roots.includes(graph.start) ||
      checkpoint.roots.some((id) => !Object.hasOwn(graph.nodes, id)))
  )
    throw Error('無效的流程準備設定')
  // Storybook runs loaders again when a toolbar setting changes. Keep both
  // the running app and the map stable until this story is unmounted.
  const maps = new WeakMap<AbortSignal, ReturnType<typeof loadMap>>()
  const apps = new WeakMap<AbortSignal, Promise<ComponentType>>()
  const frame = typeof window === 'undefined' ? null : window.frameElement
  const direct = frame?.hasAttribute('data-uf-prepared') ? checkpoint : undefined
  const interactive = frame?.id === 'storybook-preview-iframe' || frame?.hasAttribute('data-uf-node')
  return {
    name: graph.title,
    // useFlowFocus manages the cue for captures and every replay path.
    // Never blur the input or the target of a pending keyboard step.
    parameters: { layout: 'fullscreen', demoFocus: 'keep' },
    args: { node: 'overview' },
    argTypes: { node: { control: false, table: { disable: true } } },
    // Keep automatic accessibility checks on standalone stories. In the
    // manager, run from the Accessibility panel instead of on each replay.
    globals: interactive ? { a11y: { manual: true } } : {},
    loaders: [
      async ({ args, id, abortSignal }) => {
        // Read the story's actual graph before it has any generated assets.
        // The build probe never mounts the canvas or starts speculative replays.
        if (args.node === 'overview' && (window as Window & { __ufReadGraph?: boolean }).__ufReadGraph)
          return { definition: JSON.stringify({ id, graph }) }
        if (args.node !== 'overview') {
          // Hiding a parent iframe does not stop a dialog inside it from
          // taking real keyboard focus. Lock the document before mounting.
          if (
            frame?.hasAttribute('data-uf-node') &&
            window.parent.frameElement?.hasAttribute('data-uf-warm')
          ) {
            const html = document.documentElement
            if (!html.inert) {
              html.dataset.ufInert = ''
              html.inert = true
            }
          }
          const flowMount = document.documentElement.hasAttribute('data-uf-inert')
            ? deferredMount(abortSignal)
            : undefined
          const load = direct ? () => direct.load(args.node) : loadPrototype
          if (!load) return { flowMount }
          try {
            const app = apps.get(abortSignal) ?? load()
            apps.set(abortSignal, app)
            return { flowApp: await app, flowMount }
          } catch (error) {
            apps.delete(abortSignal)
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
        <FlowCanvas
          warmup={checkpoint ?? warmup}
          graph={graph}
          storyId={id}
          status={status}
          initialMap={loaded?.flowMap}
        />
      ) : (
        <Prototype key={node} App={loaded.flowApp ?? prototype} mount={loaded.flowMount} />
      ),
    play: async ({ id, args, canvasElement, loaded, abortSignal }) => {
      const { node } = args
      if (node === 'overview') return
      if (loaded.flowMount) {
        await loaded.flowMount.ready
        if (abortSignal.aborted || !canvasElement.isConnected) return
      }
      // Only the local capture tool requests this chunk.
      const recorder = window as Window & {
        __ufRecording?: boolean
        __ufCapture?: () => unknown
        __ufDefinition?: { id: string; graph: Flow; actions: string[] }
      }
      if (recorder.__ufRecording) recorder.__ufCapture = (await import('./capture')).capture
      try {
        if (direct) {
          const enter = async (target: string) => {
            if (abortSignal.aborted || !canvasElement.isConnected) return
            const doc = canvasElement.ownerDocument
            if (!Object.hasOwn(graph.nodes, target)) throw Error('流程節點不存在')
            doc.documentElement.toggleAttribute(
              'data-uf-keyboard-demo',
              graph.nodes[target].keyboardDemo === true,
            )
            doc.querySelector('[data-flow-ready]')?.removeAttribute('data-flow-ready')
            const element =
              target === node ? await direct.locate(doc, node) : await direct.enter(doc, target, node)
            if (abortSignal.aborted || !canvasElement.isConnected) return
            if (!element?.isConnected || element.ownerDocument !== doc) throw Error('狀態未就緒 ' + target)
            element.dataset.flowReady = target
          }
          await enter(node)
          if (canvasElement.isConnected) signalReady(node, enter)
          return
        }
        const actions = steps(canvasElement.ownerDocument)
        if (recorder.__ufRecording) recorder.__ufDefinition = { id, graph, actions: Object.keys(actions) }
        await replay(graph, node, actions, canvasElement)
        if (canvasElement.isConnected)
          signalReady(
            node,
            warmup
              ? (target, from) => replay(graph, target, actions, canvasElement, from)
              : undefined,
          )
      } catch (error) {
        if (canvasElement.isConnected) frame?.dispatchEvent(new Event(replayFailed))
        throw error
      }
    },
  }
}
