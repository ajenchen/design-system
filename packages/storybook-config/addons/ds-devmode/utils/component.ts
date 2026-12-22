// The public export map of the design system is the only source of names. A
// component is recognised by identity, never by its class, slot, displayName or
// a hand-written table, so a minified build and a renamed local import both
// resolve to the name an engineer can actually import.
type Registry = Map<unknown, string>
let registry: Registry | undefined
let loading: Promise<void> | undefined
let source: () => Promise<Record<string, unknown>> = () => import('@qijenchen/design-system')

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

/** The design system's own Storybook renders its source, not the installed package. */
export function setComponentSource(load: typeof source) {
  source = load
  registry = loading = undefined
}

export function loadComponents(): Promise<void> {
  loading ??= source().then(
    (exports) => {
      registry = componentNames(exports)
    },
    () => {
      // Names are additive. A failed chunk must not disable measurement, and
      // the next activation may try again.
      loading = undefined
    },
  )
  return loading
}
export const componentsReady = () => !!registry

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

type Passed = { type: unknown; props?: unknown; key?: string | null }
// What the caller handed over: elements and component types, directly, in a
// list or in a short config object (items, columns). Descendants of a passed
// element sit below its own fiber, so nested children need no walk.
function passed(value: unknown, out: Passed[], budget: { left: number }, depth = 0) {
  if (!value || budget.left-- <= 0) return
  if (typeof value === 'function') out.push({ type: value })
  if (typeof value !== 'object') return
  if ('$$typeof' in value) {
    out.push('props' in value ? (value as unknown as Passed) : { type: value })
    return
  }
  if (depth > 3) return
  if (Array.isArray(value)) for (const item of value) passed(item, out, budget, depth + 1)
  else if (Object.getPrototypeOf(value) === Object.prototype)
    for (const item of Object.values(value)) passed(item, out, budget, depth + 1)
}

// Props are immutable, so one walk per render serves every element below it.
const received = new WeakMap<object, Passed[]>()
function given(props: Record<string, unknown> | null | undefined) {
  if (!props) return []
  let list = received.get(props)
  if (!list) {
    list = []
    const budget = { left: 20000 }
    for (const value of Object.values(props)) passed(value, list, budget)
    received.set(props, list)
  }
  return list
}

// React drops element owners in production. Recover the author from the props:
// anything on the way down that the component received belongs to its caller.
function owns(component: Fiber, path: Fiber[]) {
  const items = [...given(component.memoizedProps), ...given(component.alternate?.memoizedProps)]
  return !path.some((fiber) =>
    items.some((item) =>
      item.props
        ? item.props === fiber.memoizedProps ||
          item.props === fiber.alternate?.memoizedProps ||
          // A slot clones the element and merges its props, but keeps the type.
          (typeof item.type !== 'string' && item.type === fiber.elementType && item.key === fiber.key)
        : item.type === fiber.elementType,
    ),
  )
}

/**
 * `component` is the public component that renders this very element.
 * `within` is the public component whose own markup contains it.
 * Content passed into a container belongs to the caller and gets neither.
 */
export type Identity = { component?: string; within?: string }
export function identify(el: Element): Identity {
  const own = registry && fiberOf(el)
  if (!own) return {}
  const path: Fiber[] = [own]
  let component: string | undefined
  let root = true
  for (let fiber = own.return; fiber; fiber = fiber.return) {
    if (HOST.has(fiber.tag)) root = false
    if (!root && component) break
    const name = registry!.get(fiber.elementType) ?? registry!.get(fiber.type)
    if (name) {
      if (owns(fiber, path)) {
        if (!root) return { within: name }
        component = name
      } else if (root && !component && fiber.memoizedProps?.asChild) {
        // A Button rendered as the caller's own link is still that Button.
        component = name
      }
    }
    path.push(fiber)
  }
  return component ? { component } : {}
}

// A reader looking at an icon or a label wants the control it sits in, even
// when the caller supplied that icon. Use the same control that a click picks.
export function componentOf(el: Element, host: Element): Identity {
  const found = identify(el)
  if (found.component || host === el || !host.contains(el)) return found
  const { component } = identify(host)
  return component ? { within: component } : found
}
