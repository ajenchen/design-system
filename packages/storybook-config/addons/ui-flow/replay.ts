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

const inputs = (
  'pointerdown pointerup pointermove pointerover pointerout pointerenter pointerleave ' +
  'mousedown mouseup mousemove mouseover mouseout mouseenter mouseleave touchstart touchmove touchend ' +
  'click auxclick dblclick contextmenu wheel keydown keyup keypress'
).split(' ')
/**
 * While a tab of its own walks to the screen it was asked for, a click of the reader
 * would close a dialog or take the focus halfway, and the walk would end there. Only
 * the steps reach the page until it has arrived. The browser's own keys still work.
 */
export function undisturbed<T>(doc: Document, run: () => Promise<T>) {
  const view = doc.defaultView!
  const scope = new AbortController()
  const hold = (e: Event) => {
    if (!e.isTrusted) return
    if (e instanceof view.KeyboardEvent && (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key))) return
    e.stopImmediatePropagation()
    if (e.cancelable) e.preventDefault()
  }
  for (const name of inputs)
    view.addEventListener(name, hold, { capture: true, passive: false, signal: scope.signal })
  doc.documentElement.toggleAttribute('data-uf-walking', true)
  return run().finally(() => {
    scope.abort()
    doc.documentElement.removeAttribute('data-uf-walking')
  })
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
