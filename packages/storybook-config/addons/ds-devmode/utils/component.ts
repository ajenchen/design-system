// The public export map of the design system is the only source of names. A
// component is recognised by identity, never by its class, slot, displayName or
// a hand-written table, so a minified build and a renamed local import both
// resolve to the name an engineer can actually import.
type Registry = Map<unknown, string>
type Source = () => Promise<Record<string, unknown>>
let registry: Registry | undefined
let loading: Promise<void> | undefined
let failed = false
let sources: Source[] = [() => import('@qijenchen/design-system')]

const kinds = new Set([Symbol.for('react.forward_ref'), Symbol.for('react.memo'), Symbol.for('react.lazy')])
export function componentNames(exports: Record<string, unknown>): Registry {
  const names: Registry = new Map()
  for (const [name, value] of Object.entries(exports)) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name) || /^[A-Z0-9_]+$/.test(name)) continue
    const type = value as { $$typeof?: symbol } | undefined
    if (typeof value !== 'function' && !(type?.$$typeof && kinds.has(type.$$typeof))) continue
    // Two public names can share one implementation, and nothing at runtime
    // tells them apart. Show both instead of guessing which one was imported.
    const other = names.get(value)
    names.set(value, other ? other + ' / ' + name : name)
  }
  return names
}

/** The design system's own Storybook renders its source next to apps that use the installed package. */
export function addComponentSource(load: Source) {
  sources = [...sources, load]
  registry = loading = undefined
}

export function loadComponents(): Promise<void> {
  loading ??= Promise.allSettled(sources.map((load) => load())).then((results) => {
    const loaded = results.flatMap((result) => (result.status === 'fulfilled' ? [...componentNames(result.value)] : []))
    if (loaded.length) registry = new Map(loaded)
    // Names are additive. A failed chunk must not disable measurement, and
    // the next activation may try again.
    failed = loaded.length === 0 || results.some((result) => result.status === 'rejected')
    if (failed) loading = undefined
  })
  return loading
}
export const componentsReady = () => !!registry && !failed
/** The names could not be read. Without this a reader takes "no name" for "not a component". */
export const componentsFailed = () => failed

type Fiber = {
  tag: number
  key: string | null
  type: unknown
  elementType: unknown
  memoizedProps: Record<string, unknown> | null
  return: Fiber | null
  alternate: Fiber | null
}
const HOST = new Set([5, 26, 27])

function fiberOf(el: Element): Fiber | undefined {
  const key = Object.keys(el).find((name) => name.startsWith('__reactFiber$'))
  return key ? (el as unknown as Record<string, Fiber>)[key] : undefined
}

// By convention these functions report or store something. Any other function
// may return the caller's markup, whatever its name.
const reports = /^(on|set)[A-Z]/
type Passed = { type: unknown; props?: unknown; key?: string | null }
// What the caller handed over: elements and functions, in props, lists, short
// config objects (items, columns) and inside other passed elements. A component
// may clone or unwrap its children, so the nested ones are collected as well.
function passed(value: unknown, out: Passed[], budget: { left: number }, depth = 0) {
  if (!value || budget.left-- <= 0) return
  if (typeof value === 'function') out.push({ type: value })
  if (typeof value !== 'object') return
  if ('$$typeof' in value) {
    out.push('props' in value ? (value as unknown as Passed) : { type: value })
    if ('props' in value) fields(value.props as object, out, budget, 0)
    return
  }
  // Too deep to follow. Report the list as incomplete instead of missing an element in it.
  if (depth > 6) {
    if (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype) budget.left = 0
    return
  }
  if (Array.isArray(value)) for (const item of value) passed(item, out, budget, depth + 1)
  else if (Object.getPrototypeOf(value) === Object.prototype) fields(value, out, budget, depth + 1)
}
function fields(props: object, out: Passed[], budget: { left: number }, depth: number) {
  for (const [name, value] of Object.entries(props))
    if (!(typeof value === 'function' && reports.test(name))) passed(value, out, budget, depth)
}

// Props are immutable, so one walk per render serves every element below it.
const received = new WeakMap<object, { items: Passed[]; complete: boolean }>()
function given(props: Record<string, unknown> | null | undefined) {
  if (!props) return { items: [], complete: true }
  let list = received.get(props)
  if (!list) {
    const budget = { left: 20000 }
    const items: Passed[] = []
    fields(props, items, budget, 0)
    list = { items, complete: budget.left > 0 }
    received.set(props, list)
  }
  return list
}

// A slot clones the element it was given: handlers, class, style and ref are
// merged, everything else keeps the caller's value.
const merged = /^(on[A-Z].*|className|style|ref)$/
function cloned(item: Passed, fiber: Fiber) {
  if (item.type !== fiber.elementType) return false
  if (typeof item.type !== 'string' && (item.key ?? null) === fiber.key) return true
  const from = item.props as Record<string, unknown>
  const to = fiber.memoizedProps ?? {}
  return from.children === to.children && Object.keys(from).every((name) => merged.test(name) || from[name] === to[name])
}

// React drops element owners in production. Recover the author from the props:
// anything on the way down that the component received belongs to its caller.
// When the props cannot tell, the answer is no: a missing name is better than a wrong one.
function owns(component: Fiber, path: Fiber[]) {
  const now = given(component.memoizedProps)
  const before = given(component.alternate?.memoizedProps)
  if (!now.complete || !before.complete) return false
  const items = [...now.items, ...before.items]
  // A component that got a function may be showing what it returned: a cell, a
  // tile, a panel. Below its root nothing can tell the two apart.
  const inside = path.slice(1).some((fiber) => HOST.has(fiber.tag))
  if (inside && items.some((item) => typeof item.type === 'function' && !item.props)) return false
  return !path.some((fiber) =>
    items.some((item) =>
      item.props
        ? item.props === fiber.memoizedProps || item.props === fiber.alternate?.memoizedProps || cloned(item, fiber)
        : item.type === fiber.elementType,
    ),
  )
}

// A trigger only adds handlers and ids to the element it adopts. A Button
// adopting a link also gives it a look: classes or styles that neither the
// element nor the Button's own caller wrote.
function looks(props: unknown): string[] {
  const { className, style } = (props ?? {}) as { className?: unknown; style?: object }
  return [...String(className ?? '').split(/\s+/), ...Object.entries(style ?? {}).map(String)].filter(Boolean)
}
function dresses(component: Fiber, path: Fiber[]) {
  const versions = [component.memoizedProps, component.alternate?.memoizedProps]
  for (const fiber of [...path].reverse()) {
    const same = versions.flatMap((props) =>
      given(props).items.filter((item) => item.props && cloned(item, fiber)).map((item) => [...looks(item.props), ...looks(props)]),
    )
    if (same.length) return !same.some((known) => looks(fiber.memoizedProps).every((one) => known.includes(one)))
  }
  return true
}

/**
 * `component` is the public component that renders this very element.
 * `within` is the public component whose own markup contains it.
 * Content passed into a container belongs to the caller and gets neither.
 */
export type Identity = { component?: string; within?: string }
export function identify(el: Element): Identity {
  const { component, within } = resolve(el)
  return { ...(component && { component }), ...(within && { within }) }
}
/** `slot`: the caller supplied this element and the component only merged its props into it. */
function resolve(el: Element): Identity & { slot?: boolean } {
  const own = registry && fiberOf(el)
  if (!own) return {}
  const path: Fiber[] = [own]
  let component: string | undefined
  let root = true
  let slot = false
  let trigger: string | undefined
  for (let fiber = own.return; fiber; fiber = fiber.return) {
    if (HOST.has(fiber.tag)) root = false
    if (!root && component) break
    const name = registry!.get(fiber.elementType) ?? registry!.get(fiber.type)
    if (name) {
      if (owns(fiber, path)) {
        if (!root) return { within: name }
        component = name
      } else if (root && !component && fiber.memoizedProps?.asChild) {
        // A Button rendered as the caller's own link is still that Button. A
        // trigger says nothing about the element. Prefer the component that wrote it.
        if (dresses(fiber, path)) {
          component = name
          slot = true
        } else trigger ??= name
      }
    }
    path.push(fiber)
  }
  if (component) return { component, slot }
  return trigger ? { component: trigger, slot: true } : {}
}

// An icon the caller handed to a control is worth placing: it sits in that
// Button. Any other markup of the caller stays unnamed, and so does everything
// inside an element the caller wrote and the control merely adopted.
export function componentOf(el: Element, host: Element): Identity {
  const found = identify(el)
  if (found.component || found.within || el === host || !host.contains(el) || !el.closest('svg')) return found
  const { component, slot } = resolve(host)
  return component && !slot ? { within: component } : found
}
