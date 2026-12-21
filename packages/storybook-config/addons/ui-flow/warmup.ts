import { useEffect, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { pathTo, type Flow } from './replay'
import type { Visit } from './inspect'

export type Starts = { roots: readonly string[] }
export function startFor(graph: Flow, roots: readonly string[], node: string) {
  return (
    pathTo(graph, node)
      .reverse()
      .find((id) => roots.includes(id)) ?? graph.start
  )
}

// Select a *shared* root for the visible journey without relying on hover.
// Measure after the camera has stopped. Never read layout in the input handlers.
function visibleRoots(pane: HTMLElement, graph: Flow, roots: readonly string[]) {
  const box = pane.getBoundingClientRect()

  const area = new Map<string, number>()
  for (const item of Array.from(pane.querySelectorAll<HTMLElement>('[data-step]'))) {
    const r = item.getBoundingClientRect()
    const px = Math.min(r.right, box.right) - Math.max(r.left, box.left)
    const py = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top)
    if (px <= 0 || py <= 0) continue
    const id = startFor(graph, roots, item.dataset.step!)
    const weight = (area.get(id) ?? 0) + px * py
    area.set(id, weight)
    // Prefer the entry only while the opening journey is in view from
    // its heading. Once past it, rank shared roots by visible screen area.
    if (
      item.dataset.step === graph.start &&
      px * py >= r.width * r.height * 0.98 &&
      (item.closest('[data-task]')?.getBoundingClientRect().top ?? r.top) >= box.top - 1
    )
      area.set(id, Infinity)
  }
  const max = ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 2 ? 1 : 2
  return [...area.keys()].sort((a, b) => area.get(b)! - area.get(a)!).slice(0, max)
}
type Connection = EventTarget & { saveData?: boolean; effectiveType?: string }

// Legacy warmup advances one explicitly safe path. Checkpoints prepare at
// most two independent roots, one at a time, when both are in view.
export function useWarmup(
  scroll: RefObject<HTMLElement | null>,
  graph: Flow,
  allowed?: Starts | readonly string[],
) {
  const [warm, set] = useState<Visit[]>([])
  useEffect(() => {
    const pane = scroll.current
    if (
      !allowed ||
      !('roots' in allowed ? allowed.roots : allowed).includes(graph.start) ||
      !pane ||
      window.frameElement?.id !== 'storybook-preview-iframe' ||
      !('inert' in document.documentElement)
    ) {
      set((prev) => (prev.length ? [] : prev))
      return
    }
    const connection = (navigator as Navigator & { connection?: Connection }).connection
    const controller = new AbortController()
    const options = { signal: controller.signal, passive: true, capture: true }
    const held = new Set<number>()
    let sequence = 0
    let timer = 0
    let idle = 0
    let intention: HTMLElement | null = null
    function cancel() {
      clearTimeout(timer)
      if (idle) window.cancelIdleCallback?.(idle)
      idle = 0
    }
    const restricted = () =>
      document.hidden ||
      connection?.saveData ||
      ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
    function prepare() {
      idle = 0
      if (
        controller.signal.aborted ||
        restricted() ||
        held.size ||
        !pane?.isConnected ||
        pane.dataset.moving ||
        pane.dataset.animating
      )
        return
      // Tab can scroll a card into view after focusin, clearing pointer intent.
      const focused = pane.contains(document.activeElement)
        ? document.activeElement?.closest<HTMLElement>('[data-step]')
        : null
      const card = intention ?? focused
      const area = (card ?? pane.querySelector('[data-step]'))?.querySelector('img')
      if (!area?.isConnected || !area.complete || !area.naturalWidth || !allowed) return
      if ('roots' in allowed) {
        if (app?.querySelector('[data-ready=false] iframe[data-uf-warm]')) return
        const ids = visibleRoots(pane, graph, allowed.roots)
        const key = ++sequence
        set((prev) => {
          const id = ids.find((id) => !prev.some((v) => v.id === id))
          if (!id) return prev
          const keep = prev.filter((v) => ids.includes(v.id))
          return [...keep, { id, area, plan: { start: id, key, direct: true } }]
        })
        return
      }
      const target = card?.dataset.step
      const path = pathTo(graph, target ?? graph.start)
      const barrier = path.findIndex((step) => !allowed.includes(step))
      const safe = barrier < 0 ? path : path.slice(0, barrier)
      const id = safe.at(-1)
      if (!id) return
      const fresh = { start: id, key: ++sequence }
      set((visits) => {
        const [prev] = visits
        if (prev?.id === id || (!target && prev)) return visits
        return [{ id, area, plan: prev && safe.includes(prev.id) ? prev.plan : fresh }]
      })
    }
    function schedule(event?: Event) {
      cancel()
      if (restricted()) {
        if (document.hidden) held.clear()
        intention = null
        set((prev) => (prev.length ? [] : prev))
        return
      }
      if (held.size || pane?.dataset.animating) return
      timer = window.setTimeout(
        () => {
          if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(prepare)
          else prepare()
        },
        allowed && 'roots' in allowed ? (event?.type === 'uf-prepared' ? 60 : 320) : intention ? 420 : 850,
      )
    }
    function point(e: Event) {
      if (allowed && 'roots' in allowed) return
      const el = e.type === 'focusout' ? (e as FocusEvent).relatedTarget : e.target
      let card = el instanceof Element ? el.closest<HTMLElement>('[data-step]') : null
      if (!card && el instanceof Element) {
        const dot = el.closest<HTMLElement>('[data-uf-from]')
        if (dot)
          card =
            dot
              .closest('section')
              ?.querySelector<HTMLElement>('[data-step="' + CSS.escape(dot.dataset.ufFrom!) + '"]') ?? null
      }
      if (card !== intention) {
        intention = card
        schedule()
      }
    }
    const app = pane.closest('.uf-app')
    let moving = false
    function settled(event: Event) {
      moving = false
      schedule(event)
    }
    function keepReady() {
      // Include work in the React queue, even if its iframe isn't mounted yet.
      const ready = new Set(
        Array.from(
          app?.querySelectorAll<HTMLIFrameElement>('[data-ready=true] iframe[data-uf-warm]') ?? [],
          (el) => el.dataset.ufWarm,
        ),
      )
      set((prev) => (prev.every((v) => ready.has(v.id)) ? prev : prev.filter((v) => ready.has(v.id))))
    }
    function beforePaint() {
      // The speculative iframe may execute a full bundle between a wheel event
      // and rAF. Unmount only unfinished documents before returning control.
      // A click or a reversed wheel may also cancel the projected motion.
      schedule()
      if (app?.querySelector('[data-ready=false] iframe[data-uf-warm]')) flushSync(keepReady)
    }
    function motion() {
      if (moving && pane?.dataset.animating) return
      moving = !!pane?.dataset.animating
      intention = null
      // Reflow and focus also emit view events. Only interrupt pending work
      // for a gesture, including pointer drags, pinch and keyboard zoom.
      if (moving) keepReady()
      schedule()
    }
    function pointer(e: PointerEvent) {
      if (e.type === 'pointerdown') held.add(e.pointerId)
      else held.delete(e.pointerId)
      schedule()
    }
    app?.addEventListener('uf-prepared', schedule, options)
    pane.addEventListener('pointerover', point, options)
    pane.addEventListener('focusin', point, options)
    pane.addEventListener('focusout', point, options)
    pane.addEventListener(
      'lostpointercapture',
      (e) => {
        if (e.target === pane) pointer(e)
      },
      options,
    )
    window.addEventListener(
      'blur',
      () => {
        held.clear()
        intention = null
        schedule()
      },
      options,
    )
    pane.addEventListener('pointerleave', point, { signal: controller.signal })
    pane.addEventListener('load', schedule, options)
    pane.addEventListener('uf-viewstart', beforePaint, options)
    pane.addEventListener('uf-viewchange', motion, options)
    pane.addEventListener('uf-viewend', settled, options)
    pane.addEventListener('scroll', motion, options)
    window.addEventListener('pointerdown', pointer, options)
    window.addEventListener('pointerup', pointer, options)
    window.addEventListener('pointercancel', pointer, options)
    document.addEventListener('visibilitychange', schedule, options)
    connection?.addEventListener('change', schedule, options)
    schedule()
    return () => {
      cancel()
      controller.abort()
    }
  }, [scroll, graph, allowed])
  function discard(entry?: Visit) {
    set((visits) => (entry ? visits.filter((v) => v !== entry) : []))
  }
  return [allowed ? warm : [], discard] as const
}
