type Trigger = { name?: string; key?: string; hoverText?: string }
type Named = { role: string; name: string }
/** A long-lived note about one element of a state. The capture tool locates it like a trigger. */
export type FlowNote = {
  text: string
  target: (Named | { visibleText: string }) & { scope?: Named | { heading: string } }
}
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
      notes?: FlowNote[]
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

// A JavaScript caller may pass a string. Its includes() would mistake "editor" for "edit".
export function checkpointRoots(graph: Flow, ids: unknown): ReadonlySet<string> {
  if (Array.isArray(ids)) {
    const roots = new Set<string>(ids)
    if (
      roots.has(graph.start) &&
      [...roots].every((id) => typeof id === 'string' && Object.hasOwn(graph.nodes, id))
    )
      return roots
  }
  throw Error('無效的流程準備設定')
}

type Action = () => Promise<HTMLElement>
// A replay action returns the actual element that proves the state is ready.
export async function replay(
  graph: Flow,
  target: string,
  actions: Record<string, Action>,
  root: HTMLElement,
  signal?: AbortSignal,
) {
  const doc = root.ownerDocument
  doc.querySelectorAll('[data-flow-ready]').forEach((el) => el.removeAttribute('data-flow-ready'))
  const path = pathTo(graph, target)
  doc.documentElement.toggleAttribute('data-uf-keyboard-demo', graph.nodes[target].keyboardDemo === true)
  for (const id of path) if (!Object.hasOwn(actions, id)) throw Error('無法重播 ' + id)
  for (const id of path) {
    if (signal?.aborted || !root.isConnected) return
    const element = await actions[id]()
    if (signal?.aborted || !root.isConnected) return
    if (!element?.isConnected || element.ownerDocument !== doc) throw Error('狀態未就緒 ' + id)
    if (id === target) element.dataset.flowReady = target
  }
}
