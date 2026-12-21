import { startTransition, useEffect, useLayoutEffect, useState, type ComponentType } from 'react'
import type { StoryObj } from '@storybook/react-vite'
import { FlowCanvas, loadMap } from './FlowCanvas'
import { replayFailed, signalReady, usePrototypeGuard } from './inspect'
import { replay, warmupSteps, type Flow } from './replay'

export type { Flow } from './replay'

export type UiFlowOptions = {
  graph: Flow
  steps: (doc: Document) => Parameters<typeof replay>[2]
  status?: string
  /** Only for local, deterministic prototypes whose replays have no external effects. */
  warmup?: readonly string[]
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
  const { graph, prototype, loadPrototype, steps, status } = options
  const warmup = warmupSteps(options.warmup)
  if (options.warmup !== undefined && !warmup) {
    console.warn('UI Flow: warmup 必須是節點 ID 字串陣列，已停用背景預備。')
  }
  // Storybook runs loaders again when a toolbar setting changes. Keep both
  // the running app and the map stable until this story is unmounted.
  const maps = new WeakMap<AbortSignal, ReturnType<typeof loadMap>>()
  const apps = new WeakMap<AbortSignal, Promise<ComponentType>>()
  const frame = typeof window === 'undefined' ? null : window.frameElement
  const interactive = frame?.id === 'storybook-preview-iframe' || frame?.hasAttribute('data-uf-node')
  return {
    name: graph.title,
    // A prepared story may continue its replay after Storybook's play hook.
    // The demo focus cleanup must not blur the target of a keyboard step.
    parameters: {
      layout: 'fullscreen',
      ...(frame?.hasAttribute('data-uf-prepared') ? { demoFocus: 'keep' } : {}),
    },
    args: { node: 'overview' },
    argTypes: { node: { control: false, table: { disable: true } } },
    // Keep automatic accessibility checks on standalone stories. In the
    // manager, run from the Accessibility panel instead of on each replay.
    globals: interactive ? { a11y: { manual: true } } : {},
    loaders: [
      async ({ args, id, abortSignal }) => {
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
          if (!loadPrototype) return { flowMount }
          try {
            const app = apps.get(abortSignal) ?? loadPrototype()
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
      node === 'overview' ? (
        <FlowCanvas
          warmup={warmup}
          graph={graph}
          storyId={id}
          status={status}
          initialMap={loaded?.flowMap}
        />
      ) : (
        <Prototype key={node} App={prototype ?? loaded.flowApp} mount={loaded.flowMount} />
      ),
    play: async ({ args, canvasElement, loaded, abortSignal }) => {
      const { node } = args
      if (node === 'overview') return
      if (loaded.flowMount) {
        await loaded.flowMount.ready
        if (abortSignal.aborted || !canvasElement.isConnected) return
      }
      // Only the local capture tool requests this chunk.
      const recorder = window as Window & { __ufRecording?: boolean; __ufCapture?: () => unknown }
      if (recorder.__ufRecording) recorder.__ufCapture = (await import('./capture')).capture
      try {
        const actions = steps(canvasElement.ownerDocument)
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
