type Trigger = { name?: string; key?: string; hoverText?: string }
export type Flow = {
  title: string
  start: string
  nodes: Record<
    string,
    {
      title: string
      detail: string
      from?: string
      action?: string
      trigger?: Trigger
      keyboardDemo?: boolean
    }
  >
  journeys: {
    id: string
    title: string
    goal: string
    displayFrom?: string
    path: string[]
    branchOf?: string
  }[]
  links: { from: string; to: string; action: string; trigger?: Trigger }[]
}

export function pathTo(graph: Flow, target: string) {
  const path: string[] = []
  for (let id: string | undefined = target; id; id = graph.nodes[id].from) {
    if (!Object.hasOwn(graph.nodes, id) || path.includes(id)) throw Error('無法重播 ' + id)
    path.unshift(id)
  }
  if (path[0] !== graph.start) throw Error('起點不符')
  return path
}

// Story inputs can arrive from plain JavaScript or JSON. A string's
// includes() would treat "editor" as permission to replay "edit".
export function warmupSteps(value: unknown): readonly string[] | undefined {
  return Array.isArray(value) && value.every((step) => typeof step === 'string') ? value : undefined
}

export function warmupPath(graph: Flow, target: string, allowed: readonly string[]) {
  const path = pathTo(graph, target)
  const barrier = path.findIndex((step) => !allowed.includes(step))
  return barrier < 0 ? path : path.slice(0, barrier)
}

type Action = () => Promise<HTMLElement>
// A replay action returns the actual element that proves the state is ready.
export async function replay(
  graph: Flow,
  target: string,
  actions: Record<string, Action>,
  root: HTMLElement,
  from?: string,
) {
  const doc = root.ownerDocument
  doc.querySelectorAll('[data-flow-ready]').forEach((el) => el.removeAttribute('data-flow-ready'))
  const path = pathTo(graph, target)
  doc.documentElement.toggleAttribute('data-uf-keyboard-demo', graph.nodes[target].keyboardDemo === true)
  if (from && !path.includes(from)) throw Error('起點不符')
  for (const id of path) if (!Object.hasOwn(actions, id)) throw Error('無法重播 ' + id)
  if (from) path.splice(0, path.indexOf(from) + 1)
  for (const id of path) {
    // Let pending input and canvas cancellation run before the next
    // synthetic action. Never delay an explicit foreground navigation.
    if (doc.documentElement.hasAttribute('data-uf-inert'))
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    if (!root.isConnected) return
    const element = await actions[id]()
    if (!element?.isConnected || element.ownerDocument !== doc) throw Error('狀態未就緒 ' + id)
    if (id === target) element.dataset.flowReady = target
  }
}
