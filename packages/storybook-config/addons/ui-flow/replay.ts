type Trigger = { name?: string; key?: string }
export type Flow = {
  title: string
  start: string
  nodes: Record<string, { title: string; detail: string; from?: string; action?: string; trigger?: Trigger }>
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

type Action = () => Promise<HTMLElement>
// A replay action returns the actual element that proves the state is ready.
export async function replay(
  graph: Flow,
  target: string,
  actions: Record<string, Action>,
  root: HTMLElement,
) {
  const doc = root.ownerDocument
  doc.querySelectorAll('[data-flow-ready]').forEach((el) => el.removeAttribute('data-flow-ready'))
  const path: string[] = []
  for (let id: string | undefined = target; id; id = graph.nodes[id].from) {
    if (!Object.hasOwn(graph.nodes, id) || path.includes(id) || !Object.hasOwn(actions, id))
      throw Error('無法重播 ' + id)
    path.unshift(id)
  }
  if (path[0] !== graph.start) throw Error('起點不符')
  for (const id of path) {
    if (!root.isConnected) return
    const element = await actions[id]()
    if (!element?.isConnected || element.ownerDocument !== doc) throw Error('狀態未就緒 ' + id)
    if (id === target) element.dataset.flowReady = target
  }
}
