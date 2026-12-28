// The public export map of the design system is the only source of names. A
// component is recognised by identity, never by its class, slot, displayName alone
// or a hand-written table, so a minified build and a renamed local import both
// resolve to the name an engineer can actually import.
type Registry = Map<unknown, string>
type Source = () => Promise<Record<string, unknown>>
let registry: Registry | undefined
/** The internal components that draw a public component's own grid, by the name of that public component. */
let parts: Registry = new Map()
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

// A component whose grid sits further inside lists the internal components that
// draw it under this symbol. They are not exported, so no caller can have placed
// one: identity again, not a guess from roles or class names.
const partsOf = Symbol.for('@qijenchen/design-system/parts')
export function partNames(names: Registry): Registry {
  return new Map([...names].flatMap(([type, name]) => ((type as { [partsOf]?: unknown[] })[partsOf] ?? []).map((part) => [part, name] as const)))
}

// To ship less, the design system also builds some public components without the parts its own callers never use: rows
// and empty states draw Avatar without its status dot. One function makes both, so both have the same displayName and
// the same code. Neither is enough alone: a product may call its own component Avatar, and two short ones may read alike.
function buildOf(type: unknown) {
  let at = type as { displayName?: string; render?: unknown; type?: unknown } | null | undefined
  let called = at?.displayName
  while (at && typeof at === 'object') {
    at = (at.render ?? at.type) as typeof at
    called ??= at?.displayName
  }
  return called && typeof at === 'function' && called + at
}
let builds: Registry = new Map()
const nameOf = (fiber: Fiber) => registry!.get(fiber.elementType) ?? registry!.get(fiber.type) ?? builds.get(buildOf(fiber.type))

/** An icon by the name its package exports today, then the older names that still import the same icon. */
export type IconName = { name: string; was?: string[]; from: string }
let icons: Map<unknown, IconName> | undefined

// Icons follow the same rule. The design system and products draw their own with
// the package's helper, which gives them its class and a displayName too, so only
// the export map tells whose an icon is. One icon has many exports: today's name,
// older ones, and each again as LucideX and XIcon. displayName picks today's.
export function iconNames(exports: Record<string, unknown>, from: string) {
  const all = new Map<{ displayName?: string }, string[]>()
  for (const [name, value] of Object.entries(exports)) {
    const type = value as { $$typeof?: symbol } | undefined
    if (type?.$$typeof && kinds.has(type.$$typeof)) all.set(type as object, [...(all.get(type as object) ?? []), name])
  }
  const found = new Map<unknown, IconName>()
  for (const [icon, names] of all) {
    const name = icon.displayName
    if (!name || !names.includes(name)) continue
    const was = names.filter((one) => {
      const short = one.replace(/^Lucide|Icon$/, '')
      return one !== name && (short === one || !names.includes(short))
    })
    found.set(icon, { name, ...(was.length && { was }), from })
  }
  return found
}

/** The design system's own Storybook renders its source next to apps that use the installed package. */
export function addComponentSource(load: Source) {
  sources = [...sources, load]
  registry = loading = undefined
}

export function loadComponents(): Promise<void> {
  loading ??= Promise.allSettled([import('lucide-react'), ...sources.map((load) => load())]).then((results) => {
    const [drawn, ...written] = results
    if (drawn.status === 'fulfilled') icons = iconNames(drawn.value as Record<string, unknown>, 'lucide-react')
    const loaded = written.flatMap((result) =>
      result.status === 'fulfilled' ? [...componentNames(result.value as Record<string, unknown>)] : [],
    )
    if (loaded.length) {
      registry = new Map(loaded)
      parts = partNames(registry)
      builds = new Map()
      for (const [type, name] of registry) {
        const build = buildOf(type)
        // Every overlay portal is one build under several public names. An unexported one could be any of them.
        if (build) builds.set(build, (builds.get(build) ?? name) === name ? name : '')
      }
    }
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
// Read level by level: the children a component wraps come long before the rows
// of a big table or the branches of a tree. Text and numbers can't hold markup
// and don't count towards the limit.
const limit = 20000
function passed(props: object) {
  const items: Passed[] = []
  const queue: object[] = [props]
  const seen = new Set<object>(queue)
  let complete = true
  const add = (value: unknown) => {
    if (typeof value === 'function') items.push({ type: value })
    if (!value || typeof value !== 'object') return
    let next: unknown = value
    if ('$$typeof' in value) {
      items.push('props' in value ? (value as unknown as Passed) : { type: value })
      next = (value as Partial<Passed>).props
    } else if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) return
    if (!next || typeof next !== 'object' || seen.has(next)) return
    if (queue.length >= limit) {
      complete = false
      return
    }
    seen.add(next)
    queue.push(next)
  }
  for (const at of queue) {
    if (Array.isArray(at)) at.forEach(add)
    else for (const [name, value] of Object.entries(at)) if (!(typeof value === 'function' && reports.test(name))) add(value)
  }
  return { items, complete }
}

// Props are immutable, so one walk per render serves every element below it.
const received = new WeakMap<object, ReturnType<typeof passed>>()
function given(props: Record<string, unknown> | null | undefined) {
  if (!props) return { items: [], complete: true }
  let list = received.get(props)
  if (!list) received.set(props, (list = passed(props)))
  return list
}

// A Button wraps the words of the link it adopts, so look inside the new content
// for the old. With no old content there is nothing to compare: call it held.
function holds(node: unknown, content: unknown): boolean {
  if (node === content || content == null || typeof content === 'boolean') return true
  if (Array.isArray(node)) return node.some((one) => holds(one, content))
  if (!node) return false
  if (Array.isArray(content) && content.includes(node)) return true
  return typeof node === 'object' && 'props' in node && holds((node as { props?: Record<string, unknown> }).props?.children, content)
}

// A slot clones the element it was given: handlers, class, style and ref are
// merged, everything else keeps the caller's value.
const merged = /^(on[A-Z].*|className|style|ref)$/
function cloned(item: Passed, fiber: Fiber) {
  if (item.type !== fiber.elementType) return false
  const from = item.props as Record<string, unknown>
  const to = fiber.memoizedProps ?? {}
  // A container may change any prop of a component it clones, but it keeps the
  // content. The same component around other content is a second one: an input
  // and the button handed to it can each have a tooltip.
  if (typeof item.type !== 'string' && (item.key ?? null) === fiber.key && holds(to.children, from.children)) return true
  return from.children === to.children && Object.keys(from).every((name) => merged.test(name) || from[name] === to[name])
}

// React drops element owners in production. Recover the author from the props:
// anything on the way down that the component received belongs to its caller.
// When the props cannot tell, the answer is no: a missing name is better than a wrong one.
// 'maybe' keeps that case apart from a certain no.
function owns(component: Fiber, path: Fiber[]): boolean | 'maybe' {
  const now = given(component.memoizedProps)
  const before = given(component.alternate?.memoizedProps)
  const items = [...now.items, ...before.items]
  const inside = path.slice(1).some((fiber) => HOST.has(fiber.tag))
  // With more data than can be read, only the parts inside stay unnamed. The
  // component's own root is settled by what was read first.
  // A component that got a function may be showing what it returned: a cell, a
  // tile, a panel. Below its root nothing can tell the two apart.
  const unsure =
    inside && (!(now.complete && before.complete) || items.some((item) => typeof item.type === 'function' && !item.props))
  const theirs = path.some((fiber) =>
    items.some((item) =>
      item.props
        ? item.props === fiber.memoizedProps || item.props === fiber.alternate?.memoizedProps || cloned(item, fiber)
        : item.type === fiber.elementType,
    ),
  )
  return !theirs && (unsure ? 'maybe' : true)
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

// ARIA fixes what a row or a cell must sit in. When that chain runs unbroken up to the component's own
// root, the element is a piece of the table itself, so it can be named even when its content cannot.
const holders: Record<string, string> = {
  cell: 'row',
  gridcell: 'row',
  columnheader: 'row',
  rowheader: 'row',
  row: 'rowgroup table grid treegrid',
  rowgroup: 'table grid treegrid',
}
function pieceOf(path: Fiber[]) {
  const roles = path.filter((fiber) => HOST.has(fiber.tag)).map((fiber) => String(fiber.memoizedProps?.role ?? ''))
  const [own, ...outer] = roles
  if (!holders[own] || !outer.at(-1)) return false
  const chain = outer.filter((role) => role && !/^(none|presentation|generic)$/.test(role))
  return chain.every((role, i) => holders[i ? chain[i - 1] : own]?.split(' ').includes(role)) && !holders[chain.at(-1)!]
}
const isRoot = (path: Fiber[]) => path.filter((fiber) => HOST.has(fiber.tag)).length === 1

/**
 * `component` is the public component that renders this very element.
 * `within` is the public component whose own markup contains it.
 * Content passed into a container belongs to the caller and gets neither.
 * An element that a component around it may have drawn, or may have been given, gets neither as well.
 * `icon` names the svg of an icon, whoever put it there.
 */
export type Identity = { component?: string; within?: string; icon?: IconName }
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
  let unsure = false
  for (let fiber = own.return; fiber; fiber = fiber.return) {
    if (HOST.has(fiber.tag)) root = false
    if (!root && component) break
    const whole = parts.get(fiber.type)
    if (whole && !component && !trigger && (isRoot(path) || pieceOf(path))) return { within: whole }
    const name = nameOf(fiber)
    if (name) {
      const mine = owns(fiber, path)
      if (mine === true || (mine && pieceOf(path))) {
        if (!root) return { within: name }
        component = name
      } else if (mine) unsure = true
      else if (root && !component && fiber.memoizedProps?.asChild) {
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
  // Only a trigger is known. When a component around it may have written it, the
  // reader may never have used that trigger: leave it unnamed like its neighbours.
  return trigger && !unsure ? { component: trigger, slot: true } : {}
}

// Nothing but components stands between an icon and the svg it draws.
function iconOf(el: Element) {
  for (let fiber = icons && fiberOf(el)?.return; fiber && !HOST.has(fiber.tag); fiber = fiber.return) {
    const icon = icons!.get(fiber.elementType) ?? icons!.get(fiber.type)
    if (icon) return icon
  }
}

// An icon the caller handed to a control is worth placing: it sits in that
// Button. Any other markup of the caller stays unnamed, and so does everything
// inside an element the caller wrote and the control merely adopted.
export function componentOf(el: Element, host: Element): Identity {
  const icon = iconOf(el)
  const found: Identity = { ...identify(el), ...(icon && { icon }) }
  if (found.component || found.within || el === host || !host.contains(el) || !el.closest('svg')) return found
  const { component, within, slot } = resolve(host)
  // The control can itself be a part further inside: an Avatar draws its circle one level down.
  // A cell only holds what the caller put there, so an icon in it stays unnamed.
  const owner = component ? !slot && component : !holders[host.getAttribute('role') ?? ''] && within
  return owner ? { ...(icon && { icon }), within: owner } : found
}
