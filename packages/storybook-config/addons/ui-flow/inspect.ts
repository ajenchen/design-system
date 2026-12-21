import { addons } from 'storybook/preview-api'
import { useLayoutEffect, useState } from 'react'

type Channel = ReturnType<typeof addons.getChannel>
type Mode = 'off' | 'live' | 'pin'
const event = (key: string) => 'ds-devmode/' + key
const toggle = event('toggle')
const clear = event('clear')
const ready = 'ui-flow:replayed'
export type Point = { x: number; y: number; deep: boolean }
export type Visit = {
  id: string
  area: HTMLImageElement
  point?: Point
  origin?: HTMLElement
}

export const exitPreview = 'ui-flow:exit'
export function exitShortcut(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return false
  e.preventDefault()
  e.stopImmediatePropagation()
  return !e.repeat
}

// Both direct node links and embedded replays can leave focus on a real form.
// Keep inspection shortcuts and keyboard navigation, but never submit or edit.
export function usePrototypeGuard() {
  const bus = addons.getChannel()
  useLayoutEffect(() => {
    const scope = new AbortController()
    const guard = (e: Event) => {
      // The nested document does not bubble key events to the canvas.
      if (e instanceof KeyboardEvent && e.type === 'keydown') {
        const host = window.frameElement
        if (host?.hasAttribute('data-uf-node') && exitShortcut(e)) {
          host.dispatchEvent(new CustomEvent(exitPreview))
          return
        }
      }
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
      window.addEventListener(name, guard, {
        capture: true,
        signal: scope.signal,
      })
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
export function useCanvasMode(root: React.RefObject<HTMLElement | null>, open: (visit: Visit) => void) {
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
      if (e.type === 'auxclick') e.preventDefault()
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
      if (!area || !id || !link) return
      const box = area.getBoundingClientRect()
      const point =
        el === area && e.detail > 0
          ? {
              x: (e.clientX - box.left) / box.width,
              y: (e.clientY - box.top) / box.height,
              deep: e.ctrlKey || e.metaKey || e.detail > 1,
            }
          : undefined
      open({ id, area, point, origin: link })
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
      window.addEventListener(name, capture, {
        capture: true,
        signal: scope.signal,
      })
    return () => scope.abort()
  }, [mode, open, root])
  return mode
}

// A suspended prototype may finish replaying while a different frame owns
// inspection. It must never clear the panel or relay commands until resumed.
const owners = new WeakMap<Channel, HTMLIFrameElement>()
export function connectFrame(frame: HTMLIFrameElement, id: string, done: (error?: string) => void) {
  const outer = addons.getChannel()
  let inner: Channel | undefined
  let current: Visit | undefined
  let forwarding = false
  let pending = true
  let paused = true
  const stop = new AbortController()
  const active = () => !stop.signal.aborted && !paused && owners.get(outer) === frame
  const subscriptions: Array<() => void> = []
  const listen = (channel: Channel, name: string, fn: (v: any) => void) => {
    channel.on(name, fn)
    subscriptions.push(() => channel.off(name, fn))
  }
  function relay(channel: Channel, name: string, value?: unknown) {
    if (forwarding || !active()) return
    forwarding = true
    try {
      channel.emit(name, value)
    } finally {
      forwarding = false
    }
  }
  function status(message: string) {
    if (active() && mode() !== 'off') outer.emit(event('reveal'), message)
  }
  const mode = (): Mode => outer.last(toggle)?.[0] ?? 'off'
  function pick(point?: Point) {
    if (!inner || !active() || mode() === 'off') return
    relay(inner, clear)
    relay(inner, toggle, 'live')
    const pickMode = outer.last(event('pick-mode'))?.[0]
    if (pickMode) inner.emit(event('pick-mode'), pickMode)
    try {
      if (!inner.listenerCount(event('pick-point'))) throw Error('Dev Mode unavailable')
      if (point) {
        inner.emit(event('pick-point'), point)
        if (!frame.contentDocument?.querySelector('[data-ds-selection]')) throw Error('No selection')
      } else {
        outer.emit(clear)
        if (mode() === 'pin') relay(outer, toggle, 'live')
      }
      done()
    } catch {
      relay(inner, clear)
      const message = '無法選取這個位置。請點選其他元素，或重試。'
      status(message)
      done(message)
    }
  }
  function attach(channel: Channel) {
    if (!active()) return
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
    // Layer navigation can reply synchronously while relay is still running.
    listen(channel, event('inspect'), (payload) => {
      if (active() && mode() !== 'off') outer.emit(event('inspect'), payload)
    })
    listen(channel, event('reveal'), () => {
      if (active()) outer.emit(event('reveal'))
    })
    listen(channel, clear, () => {
      if (active() && !forwarding) outer.emit(clear)
    })
    if (mode() !== 'off') pick(current?.point)
    else done()
  }
  function detach() {
    for (const unsubscribe of subscriptions.splice(0)) unsubscribe()
    inner?.emit(toggle, 'off')
    if (owners.get(outer) === frame) owners.delete(outer)
  }
  const fail = () => {
    if (!stop.signal.aborted && pending) {
      pending = false
      const message = '無法重現這個畫面。請重試或回到流程。'
      status(message)
      done(message)
    }
  }
  const timeout = window.setTimeout(fail, 18000)
  frame.addEventListener(
    ready,
    async (e) => {
      const detail = (e as CustomEvent<{ channel: Channel; id: string }>).detail
      const doc = frame.contentDocument
      if (
        !pending ||
        !doc ||
        detail.id !== id ||
        doc.querySelector<HTMLElement>('[data-flow-ready]')?.dataset.flowReady !== id
      )
        return
      try {
        await doc.fonts.ready
        for (let i = 0; i < 2; i++) {
          await new Promise(requestAnimationFrame)
          if (stop.signal.aborted || !pending || frame.contentDocument !== doc) return
          const moves = doc
            .getAnimations()
            .filter(
              (a) =>
                (a.pending || a.playState === 'running') &&
                typeof a.effect?.getComputedTiming().endTime === 'number' &&
                Number(a.effect.getComputedTiming().endTime) <= 600,
            )
          await Promise.allSettled(moves.map((a) => a.finished))
        }
        if (stop.signal.aborted || !pending || frame.contentDocument !== doc) return
        inner = detail.channel
        attach(inner)
        pending = false
        window.clearTimeout(timeout)
      } catch {
        fail()
      }
    },
    { signal: stop.signal },
  )
  return {
    sync(visit: Visit, suspend: boolean) {
      const moved = visit.point && current?.point !== visit.point
      current = visit
      if (paused !== suspend) {
        paused = suspend
        if (paused) detach()
        else {
          owners.set(outer, frame)
          if (visit.point && mode() !== 'off') status('正在讀取元件規格…')
          else outer.emit(clear)
          if (inner) attach(inner)
        }
      } else if (moved) {
        status('正在讀取元件規格…')
        pick(visit.point)
      }
    },
    dispose() {
      const owned = active()
      stop.abort()
      clearTimeout(timeout)
      detach()
      if (owned) outer.emit(clear)
    },
  }
}
