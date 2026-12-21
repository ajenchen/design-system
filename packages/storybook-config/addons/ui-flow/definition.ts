import { pathTo, type Flow } from './replay.js'

type Control = { role: string; name: string }
type Trigger =
  | { key: 'Escape' }
  | (Control & { scope?: Control | { heading: string }; hoverText?: string; visibleText?: string })

type State = Omit<Flow['nodes'][string], 'trigger'> & {
  trigger?: Trigger
  keepToast?: boolean
  run: (doc: Document) => Promise<HTMLElement>
  journey?: Omit<Flow['journeys'][number], 'path'>
  links?: { to: string; action: string; trigger: Trigger }[]
}

/** Name a task at its destination. Every other leaf gets its own task by default. */
export function defineUiFlow({
  title,
  start,
  nodes,
}: {
  title: string
  start: string
  nodes: Record<string, State>
}) {
  const graph: Flow = { title, start, nodes: {}, journeys: [], links: [] }
  const entries = Object.entries(nodes)
  const parents = new Set(entries.map(([, state]) => state.from))
  const actions = new Map<string, State['run']>()

  if (!Object.hasOwn(nodes, start)) throw Error('找不到流程起點 ' + start)
  graph.nodes = Object.fromEntries(
    entries.map(([id, { run, journey, links = [], ...state }]) => {
      if (typeof run !== 'function') throw Error('節點缺少重播操作 ' + id)
      if (
        id === start
          ? state.from || state.action || state.trigger
          : !state.from || !state.action || !state.trigger
      )
        throw Error('節點的來源或觸發操作有誤 ' + id)
      actions.set(id, run)
      for (const link of links) {
        if (!Object.hasOwn(nodes, link.to)) throw Error('找不到回跳目標 ' + link.to)
        graph.links.push({ ...link, from: id })
      }
      return [id, state]
    }),
  )

  const seen = new Set<string>()
  const tasks = new Map<string, Flow['journeys'][number]>()
  for (const [id, state] of entries) {
    if (!state.journey && parents.has(id)) continue
    const journey = state.journey ?? { id, title: state.title, goal: state.detail }
    if (tasks.has(journey.id)) throw Error('重複的任務 ' + journey.id)
    const path = pathTo(graph, id)
    for (const key of path) seen.add(key)
    tasks.set(journey.id, { ...journey, path })
  }
  // A disconnected cycle has no leaf, so it wouldn't be reached by pathTo.
  for (const id of actions.keys()) if (!seen.has(id)) throw Error('無法抵達節點 ' + id)
  graph.journeys = [...tasks.values()]
  for (const { branchOf } of graph.journeys) {
    if (branchOf && (!tasks.has(branchOf) || tasks.get(branchOf)?.branchOf))
      throw Error('找不到分支所屬的主線 ' + branchOf)
  }

  const steps = (doc: Document) =>
    Object.fromEntries(Array.from(actions, ([id, run]) => [id, () => run(doc)]))
  return { graph, steps }
}
