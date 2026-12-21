import { addons } from 'storybook/preview-api'
import { useLayoutEffect, useState } from 'react'

type Channel = ReturnType<typeof addons.getChannel>
type Mode = 'off' | 'live' | 'pin'
const event = (key: string) => 'ds-devmode/' + key
const toggle = event('toggle')
const clear = event('clear')
const ready = 'ui-flow:replayed'
export type Point = { x: number; y: number; deep: boolean }
export type Visit = { id: string; area: HTMLImageElement; point?: Point }

// Both direct node links and embedded replays can leave focus on a real form.
// Keep inspection shortcuts and keyboard navigation, but never submit or edit.
export function usePrototypeGuard() {
  const bus = addons.getChannel()
  useLayoutEffect(() => {
    const scope = new AbortController()
    const guard = (e: Event) => {
      if ((bus.last(toggle)?.[0] ?? 'off') === 'off') return
      if (e instanceof KeyboardEvent) {
        const field = (e.target as Element)?.closest?.('input,textarea,select,[contenteditable=true]')
        if (
          e.key === 'Tab' ||
          (e.altKey && e.code === 'KeyI') ||
          (!field && (e.key === 'Escape' || e.key.startsWith('Arrow') || e.code === 'KeyH')) ||
          ((e.metaKey || e.ctrlKey) && e.code === 'KeyC')
        )
          return
      }
      e.preventDefault()
      e.stopPropagation()
    }
    for (const name of ['beforeinput', 'submit', 'keydown', 'keyup', 'keypress'])
      window.addEventListener(name, guard, { capture: true, signal: scope.signal })
    return () => scope.abort()
  }, [bus])
}

// Expose only this mounted story's channel, only to its own same-origin flow canvas.
export function signalReady(id: string) {
  const host = window.frameElement
  if (host?.getAttribute('data-uf-node') === id) {
    host.dispatchEvent(new CustomEvent(ready, { detail: { id, channel: addons.getChannel() } }))
  }
}

export const actions = new WeakMap<Element, () => void>()
export function useCanvasMode(
  root: React.RefObject<HTMLElement | null>,
  open: (visit: Visit) => void,
  pan: (event: PointerEvent) => void,
) {
  const bus = addons.getChannel()
  const [mode, set] = useState<Mode>(() => bus.last(toggle)?.[0] ?? 'off')
  useLayoutEffect(() => {
    bus.on(toggle, set)
    return () => {
      bus.off(toggle, set)
    }
  }, [bus])
  // The host inspector guards clicks at document capture. Keep canvas navigation local.
  useLayoutEffect(() => {
    if (mode === 'off') return
    const scope = new AbortController()
    const capture = (e: Event) => {
      const el = e.target
      if (!(el instanceof Element) || !root.current?.contains(el)) return
      e.stopPropagation()
      if (e.type === 'pointerdown') {
        if (e instanceof PointerEvent) pan(e)
        return
      }
      if (e.type !== 'click' || !(e instanceof MouseEvent)) return
      e.preventDefault()
      const action = el.closest('button')
      if (action) {
        if (!action.disabled) actions.get(action)?.()
        return
      }
      const link = el.closest<HTMLElement>('.uf-open')
      const area = link?.querySelector('img')
      const id = link?.closest<HTMLElement>('[data-step]')?.dataset.step
      if (!area || !id) return
      const box = area.getBoundingClientRect()
      const point =
        el === area && e.detail > 0
          ? {
              x: (e.clientX - box.left) / box.width,
              y: (e.clientY - box.top) / box.height,
              deep: e.ctrlKey || e.metaKey || e.detail > 1,
            }
          : undefined
      open({ id, area, point })
    }
    for (const name of [
      'pointerdown',
      'pointerup',
      'mousedown',
      'mouseup',
      'mouseover',
      'mouseout',
      'click',
      'dblclick',
      'auxclick',
    ])
      window.addEventListener(name, capture, { capture: true, signal: scope.signal })
    return () => scope.abort()
  }, [mode, open, pan, root])
  return mode
}

export function connectFrame(frame: HTMLIFrameElement, visit: Visit, done: (error?: string) => void) {
  const outer = addons.getChannel()
  let inner: Channel | undefined
  let disposed = false
  let forwarding = false
  let pending = true
  const stop = new AbortController()
  const subscriptions: Array<() => void> = []
  const listen = (channel: Channel, name: string, fn: (v: any) => void) => {
    channel.on(name, fn)
    subscriptions.push(() => channel.off(name, fn))
  }
  function relay(channel: Channel, name: string, value?: unknown) {
    if (forwarding || disposed) return
    forwarding = true
    try {
      channel.emit(name, value)
    } finally {
      forwarding = false
    }
  }
  const mode = (): Mode => outer.last(toggle)?.[0] ?? 'off'
  const fail = () => {
    if (!disposed && pending) {
      pending = false
      done('無法重現這個畫面。請重試或回到流程。')
    }
  }
  const timeout = window.setTimeout(fail, 18000)
  outer.emit(clear)
  frame.addEventListener(
    ready,
    async (e) => {
      const detail = (e as CustomEvent<{ channel: Channel; id: string }>).detail
      const doc = frame.contentDocument
      if (
        disposed ||
        !pending ||
        !doc ||
        detail.id !== visit.id ||
        doc.querySelector<HTMLElement>('[data-flow-ready]')?.dataset.flowReady !== visit.id
      )
        return
      try {
        await doc.fonts.ready
        for (let i = 0; i < 2; i++) {
          await new Promise(requestAnimationFrame)
          const moves = doc
            .getAnimations()
            .filter(
              (a) =>
                Number.isFinite(a.effect?.getComputedTiming().endTime) &&
                (a.pending || a.playState === 'running'),
            )
          await Promise.allSettled(moves.map((a) => a.finished))
        }
        if (disposed || !pending || frame.contentDocument !== doc) return
        const channel = detail.channel
        inner = channel
        for (const key of [
          'layer',
          'pick-mode',
          'select-ancestor',
          'force-state',
          'hotmap-highlight',
          'hotmap-clear',
        ]) {
          const name = event(key)
          listen(outer, name, (v) => relay(channel, name, v))
        }
        listen(outer, toggle, (v: Mode) => {
          if (!forwarding && v !== channel.last(toggle)?.[0]) relay(channel, toggle, v)
        })
        listen(channel, toggle, (v: Mode) => {
          if (!forwarding && v !== mode()) relay(outer, toggle, v)
        })
        // Inspection replies may be synchronous during a layer selection.
        listen(channel, event('inspect'), (payload) => {
          if (!disposed && mode() !== 'off') outer.emit(event('inspect'), payload)
        })
        listen(channel, clear, () => {
          if (!disposed) outer.emit(clear)
        })
        const active = mode() !== 'off'
        if (active) {
          if (!channel.listenerCount(toggle)) throw Error('Dev Mode unavailable')
          relay(channel, toggle, 'live')
          const pick = outer.last(event('pick-mode'))?.[0]
          if (pick) channel.emit(event('pick-mode'), pick)
          const p = visit.point
          if (p) {
            const win = doc.defaultView!
            const x = p.x * win.innerWidth,
              y = p.y * win.innerHeight
            const hit = doc.elementFromPoint(x, y)
            if (!hit || hit === doc.body || hit === doc.documentElement) throw Error('Missing live layer')
            // The inspector pins the last hovered layer. No click, activation or submit.
            const over = new win.MouseEvent('mouseover', {
              clientX: x,
              clientY: y,
              bubbles: false,
              ctrlKey: p.deep,
            })
            const halt = (e: Event) => {
              if (e === over) e.stopImmediatePropagation()
            }
            doc.addEventListener('mouseover', halt, true)
            try {
              hit.dispatchEvent(over)
            } finally {
              doc.removeEventListener('mouseover', halt, true)
            }
            channel.emit(toggle, 'pin')
            if (!doc.querySelector('[data-ds-selection]')) throw Error('No selection')
          } else if (mode() === 'pin') relay(outer, toggle, 'live')
        }
        pending = false
        window.clearTimeout(timeout)
        done()
      } catch {
        fail()
      }
    },
    { signal: stop.signal },
  )
  return () => {
    disposed = true
    stop.abort()
    clearTimeout(timeout)
    subscriptions.forEach((unsubscribe) => unsubscribe())
    if (inner) inner.emit(toggle, 'off')
    outer.emit(clear)
  }
}
