import type { ComponentType } from 'react'
import type { StoryObj } from '@storybook/react-vite'
import { FlowCanvas, loadMap } from './FlowCanvas'
import { signalReady, usePrototypeGuard } from './inspect'
import { replay, type Flow } from './replay'

export type { Flow } from './replay'

export type UiFlowOptions = {
  graph: Flow
  steps: (doc: Document) => Parameters<typeof replay>[2]
  status?: string
} & (
  | { prototype: ComponentType; loadPrototype?: never }
  | { prototype?: never; loadPrototype: () => Promise<ComponentType> }
)

// Both direct node links and canvas replays must protect real form controls.
function Prototype({ App }: { App: ComponentType }) {
  usePrototypeGuard()
  return <App />
}

/** One CSF story per feature. The app owns the states and the operations that reach them. */
export function createUiFlow(options: UiFlowOptions): StoryObj<{ node: string }> {
  const { graph, prototype, loadPrototype, steps, status } = options
  // Storybook runs loaders again when a toolbar setting changes. Keep both
  // the running app and the map stable until this story is unmounted.
  const maps = new WeakMap<AbortSignal, ReturnType<typeof loadMap>>()
  const apps = new WeakMap<AbortSignal, Promise<ComponentType>>()
  const frame = typeof window === 'undefined' ? null : window.frameElement
  const interactive = frame?.id === 'storybook-preview-iframe' || frame?.hasAttribute('data-uf-node')
  return {
    name: graph.title,
    parameters: { layout: 'fullscreen' },
    args: { node: 'overview' },
    argTypes: { node: { control: false, table: { disable: true } } },
    // Keep automatic accessibility checks on standalone stories. In the
    // manager, run from the Accessibility panel instead of on each replay.
    globals: interactive ? { a11y: { manual: true } } : {},
    loaders: [
      async ({ args, id, abortSignal }) => {
        if (args.node !== 'overview') {
          if (!loadPrototype) return {}
          const app = apps.get(abortSignal) ?? loadPrototype()
          apps.set(abortSignal, app)
          try {
            return { flowApp: await app }
          } catch (error) {
            apps.delete(abortSignal)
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
        <FlowCanvas graph={graph} storyId={id} status={status} initialMap={loaded?.flowMap} />
      ) : (
        <Prototype key={node} App={prototype ?? loaded.flowApp} />
      ),
    play: async ({ args, canvasElement }) => {
      const { node } = args
      if (node === 'overview') return
      // Only the local capture tool requests this chunk.
      const recorder = window as Window & { __ufRecording?: boolean; __ufCapture?: () => unknown }
      if (recorder.__ufRecording) recorder.__ufCapture = (await import('./capture')).capture
      await replay(graph, node, steps(canvasElement.ownerDocument), canvasElement)
      if (canvasElement.isConnected) signalReady(node)
    },
  }
}
