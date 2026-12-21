import type { ComponentType } from 'react'
import type { StoryObj } from '@storybook/react-vite'
import { FlowCanvas } from './FlowCanvas'
import { signalReady, usePrototypeGuard } from './inspect'
import { replay, type Flow } from './replay'

export type { Flow } from './replay'

export type UiFlowOptions = {
  graph: Flow
  prototype: ComponentType
  steps: (doc: Document) => Parameters<typeof replay>[2]
  status?: string
}

// Both direct node links and canvas replays must protect real form controls.
function Prototype({ App }: { App: ComponentType }) {
  usePrototypeGuard()
  return <App />
}

/** One CSF story per feature. The app owns the states and the operations that reach them. */
export function createUiFlow({ graph, prototype, steps, status }: UiFlowOptions): StoryObj<{ node: string }> {
  return {
    name: graph.title,
    parameters: { layout: 'fullscreen' },
    args: { node: 'overview' },
    argTypes: { node: { control: false, table: { disable: true } } },
    render: ({ node }, { id }) =>
      node === 'overview' ? (
        <FlowCanvas graph={graph} storyId={id} status={status} />
      ) : (
        <Prototype key={node} App={prototype} />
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
