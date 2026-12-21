import { useEffect, useState, type RefObject } from 'react'
import { pathTo, type Flow } from './replay'
import type { Visit } from './inspect'

type Connection = EventTarget & { saveData?: boolean; effectiveType?: string }

// Keep a single speculative visit. The first screen is useful for every
// journey. Only advance through paths explicitly marked safe by the author.
export function useWarmup(scroll: RefObject<HTMLElement | null>, graph: Flow, allowed?: readonly string[]) {
  const [warm, set] = useState<Visit>()
  useEffect(() => {
    const pane = scroll.current
    if (
      !allowed?.includes(graph.start) ||
      !pane ||
      window.frameElement?.id !== 'storybook-preview-iframe' ||
      !('inert' in document.documentElement)
    ) {
      set(undefined)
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
      if (controller.signal.aborted || restricted() || held.size || !pane?.isConnected || pane.dataset.moving)
        return
      // Tab can scroll a card into view after focusin, clearing pointer intent.
      const focused = pane.contains(document.activeElement)
        ? document.activeElement?.closest<HTMLElement>('[data-step]')
        : null
      const card = intention ?? focused
      const area = (card ?? pane.querySelector('[data-step]'))?.querySelector('img')
      if (!area?.isConnected || !area.complete || !area.naturalWidth || !allowed) return
      const target = card?.dataset.step
      const path = pathTo(graph, target ?? graph.start)
      const barrier = path.findIndex((step) => !allowed.includes(step))
      const safe = barrier < 0 ? path : path.slice(0, barrier)
      const id = safe.at(-1)
      if (!id) return
      const fresh = { start: id, key: ++sequence }
      set((prev) => {
        if (prev?.id === id || (!target && prev)) return prev
        return { id, area, plan: prev && safe.includes(prev.id) ? prev.plan : fresh }
      })
    }
    function schedule() {
      cancel()
      if (restricted()) {
        if (document.hidden) held.clear()
        intention = null
        set(undefined)
        return
      }
      if (held.size) return
      timer = window.setTimeout(
        () => {
          if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(prepare)
          else prepare()
        },
        intention ? 420 : 850,
      )
    }
    function point(e: Event) {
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
    function motion() {
      intention = null
      // Never tear down a ready preview just because the camera moved.
      if (app?.lastElementChild?.getAttribute('data-ready') === 'false') set(undefined)
      schedule()
    }
    function pointer(e: PointerEvent) {
      if (e.type === 'pointerdown') held.add(e.pointerId)
      else held.delete(e.pointerId)
      schedule()
    }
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
    pane.addEventListener('uf-viewchange', motion, options)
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
  return [allowed ? warm : undefined, set] as const
}
