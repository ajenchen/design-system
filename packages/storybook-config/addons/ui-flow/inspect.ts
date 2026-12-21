import { addons } from 'storybook/preview-api'
import { useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import type { InspectPayload } from '../ds-devmode/constants'
import { recordedFrame, recordedPeer, recordedPick, recordedSpacing } from './recorded'
import type { MapData } from './scene'
import { forwardMapKey } from './gestures'

type Channel = ReturnType<typeof addons.getChannel>
type Mode = 'off' | 'live' | 'pin'
const event = (key: string) => 'ds-devmode/' + key
const toggle = event('toggle')
const clear = event('clear')
const ready = 'ui-flow:replayed'
export const replayFailed = 'ui-flow:failed'
export type Point = { x: number; y: number; deep: boolean }
export type Visit = {
  id: string
  area: HTMLImageElement
  point?: Point
  hoverSource?: { text: string; x: number; y: number }
  origin?: HTMLElement
  plan?: { start: string; key: number; direct?: boolean }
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
      if (e instanceof KeyboardEvent && (e.type === 'keydown' || e.type === 'keyup') && forwardMapKey(e)) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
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
    // Moving focus to an inspector control blurs the nested window. Menus
    // treat that as dismissal. Keep element blur and normal replay intact.
    if (window.frameElement?.hasAttribute('data-uf-node'))
      window.addEventListener(
        'blur',
        (e) => {
          if (e.target === window && (bus.last(toggle)?.[0] ?? 'off') !== 'off') e.stopImmediatePropagation()
        },
        { capture: true, signal: scope.signal },
      )
    for (const name of ['beforeinput', 'submit', 'keydown', 'keyup', 'keypress'])
      window.addEventListener(name, guard, {
        capture: true,
        signal: scope.signal,
      })
    return () => scope.abort()
  }, [bus])
}

// Expose only this mounted story's channel, only to its own same-origin flow canvas.
type Advance = (target: string, from: string) => Promise<void>
export function signalReady(id: string, advance?: Advance) {
  const host = window.frameElement
  if (host?.getAttribute('data-uf-node') === id) {
    host.dispatchEvent(new CustomEvent(ready, { detail: { id, advance, channel: addons.getChannel() } }))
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
              // Freeze the pick policy for this click, even if replay takes longer.
              deep: e.ctrlKey || e.metaKey || e.detail > 1 || bus.last(event('pick-mode'))?.[0] === 'dom',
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
  }, [bus, mode, open, root])
  return mode
}

// A suspended prototype may finish replaying while a different frame owns
// inspection. It must never clear the panel or relay commands until resumed.
const owners = new WeakMap<Channel, HTMLIFrameElement>()
export function connectFrame(
  frame: HTMLIFrameElement,
  id: string,
  done: (error?: string) => void,
  story: string,
  data: MapData,
  outline: (rect?: InspectPayload['rect']) => void,
  url: string,
  loading: () => void,
  measure: (spec?: InspectPayload) => void,
  retryReplay?: () => void,
) {
  const outer = addons.getChannel()
  let recorded: InspectPayload | undefined
  let snapshot: NonNullable<Awaited<ReturnType<typeof recordedFrame>>> | undefined
  let lastHit: InspectPayload | undefined
  let hover: Point | undefined
  let launch = 0
  let timeout = 0
  let advance: Advance | undefined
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
  const unavailable = '無法重現這個畫面。請重試或回到流程。'
  function fallback(message: string) {
    if (recorded && active() && mode() !== 'off') {
      const info = {
        ...(snapshot ? recordedSpacing(snapshot, recorded, lastHit) : recorded),
        recordedOnly: true,
      }
      measure(info)
      outer.emit(event('inspect'), info)
    } else status(message)
    done(message)
  }
  function compare(point?: Point) {
    if (!active() || mode() !== 'pin') return
    if (!point && !hover) return
    if (point && outer.last(event('pick-mode'))?.[0] === 'dom') point = { ...point, deep: true }
    hover = point
    if (inner && !recorded) inner.emit(event('compare-point'), point ?? null)
    else if (recorded && snapshot) {
      const hit = point && recordedPeer(snapshot, recorded, point)
      if (lastHit === hit) return
      lastHit = hit
      const info = recordedSpacing(snapshot, recorded, hit)
      measure(info)
      outer.emit(event('inspect'), pending ? info : { ...info, recordedOnly: true })
    }
  }
  function prepare(visit: Visit) {
    const previous = snapshot
    snapshot = lastHit = hover = undefined
    measure()
    recorded = undefined
    outline()
    status(!pending && !inner ? unavailable : '正在讀取元件規格…')
    const point = visit.point
    if (!point || mode() === 'off') return
    // A genuine discrepancy leaves the screenshot on top. Subsequent picks
    // must still target what the reader sees, not the control behind it.
    if (inner) {
      if (previous) {
        recorded = recordedPick(previous, point)
        if (recorded) {
          snapshot = previous
          outline(recorded.rect)
        }
      }
      return
    }
    Promise.resolve(recordedFrame(story, id, data)).then((frame) => {
      // Replay, a later click, another frame or closing Dev Mode can all win.
      if (inner || !active() || current !== visit || mode() === 'off') return
      const spec = frame && recordedPick(frame, point)
      if (!frame || !spec) {
        // No recorded answer at this point. Don't debounce the only way
        // to resolve the click (including older captures and failed requests).
        if (launch) {
          clearTimeout(launch)
          start()
        }
        return
      }
      if (mode() !== 'pin') relay(outer, toggle, 'pin')
      snapshot = frame
      recorded = spec
      lastHit = hover && recordedPeer(frame, spec, hover)
      const info = recordedSpacing(frame, spec, lastHit)
      outline(spec.rect)
      measure(info)
      outer.emit(event('inspect'), pending ? info : { ...info, recordedOnly: true })
    })
  }
  function pick(point?: Point) {
    if (!inner || !active() || mode() === 'off') return
    relay(inner, clear)
    relay(inner, toggle, 'live')
    const pickMode = outer.last(event('pick-mode'))?.[0]
    if (pickMode) inner.emit(event('pick-mode'), pickMode)
    try {
      if (!inner.listenerCount(event('pick-point'))) throw Error('Dev Mode unavailable')
      if (point) {
        inner.emit(event('pick-point'), { ...point, expectedName: recorded?.recorded })
        if (recorded || !frame.contentDocument?.querySelector('[data-ds-selection]'))
          throw Error('No selection')
      } else {
        outer.emit(clear)
        if (mode() === 'pin') relay(outer, toggle, 'live')
      }
      done()
    } catch {
      relay(inner, clear)
      fallback(recorded ? '原型與取景不符，保留取景規格。' : '無法選取這個位置。請點選其他元素，或重試。')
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
    listen(channel, event('inspect'), (payload: InspectPayload) => {
      if (!active() || mode() === 'off') return
      if (recorded) {
        // A hover-only action or a changed replay must not silently replace
        // the user's selection with the container behind it.
        const { tag, rect } = recorded
        const axes = ['x', 'y', 'width', 'height'] as const
        // A popup may snap to a neighboring CSS pixel. Allow a one-pixel
        // translation only, never a different control, size or distant target.
        if (
          payload.tag !== tag ||
          axes.some((k) => {
            const delta = Math.abs(payload.rect[k] - rect[k])
            return k === 'x' || k === 'y' ? delta > 1 : delta >= 1
          })
        )
          return
        recorded = undefined
        snapshot = lastHit = undefined
      }
      measure(payload)
      outer.emit(event('inspect'), payload)
    })
    listen(channel, event('reveal'), () => {
      if (active()) outer.emit(event('reveal'))
    })
    listen(channel, clear, () => {
      if (active() && !forwarding) {
        measure()
        outer.emit(clear)
      }
    })
    if (mode() !== 'off') {
      if (current?.hoverSource) channel.emit(event('hover-source'), current.hoverSource)
      pick(current?.point)
      if (hover) compare(hover)
    } else done()
  }
  function detach() {
    for (const unsubscribe of subscriptions.splice(0)) unsubscribe()
    inner?.emit(toggle, 'off')
    if (owners.get(outer) === frame) owners.delete(outer)
  }
  const fail = () => {
    if (!stop.signal.aborted && pending) {
      pending = false
      // An activated checkpoint still needs the canonical replay if the
      // reader switched to inspection before activation finished.
      if (!paused && retryReplay) retryReplay()
      else fallback(unavailable)
    }
  }
  function start() {
    launch = 0
    frame.src = url
    // Only allocate the nested browsing context when replay really starts.
    // Rapid picks can now be answered without initializing a blank document.
    frame.ownerDocument.body.append(frame)
    timeout = window.setTimeout(fail, 18000)
  }
  frame.addEventListener(replayFailed, fail, { signal: stop.signal })
  // A failed speculative navigation must not become an 18-second wait on click.
  frame.addEventListener(
    'load',
    () => {
      const doc = frame.contentDocument
      if (!doc || (doc.URL !== 'about:blank' && !doc.getElementById('storybook-root'))) fail()
    },
    { signal: stop.signal },
  )
  // Continue a prepared path without remounting or repeating earlier actions.
  function proceed() {
    if (!current || current.id === id || !inner || !advance) return false
    const from = id,
      run = advance,
      channel = inner
    advance = inner = undefined
    pending = true
    loading()
    id = frame.dataset.ufNode = current.id
    clearTimeout(timeout)
    timeout = window.setTimeout(fail, 18000)
    void run(id, from).then(() => {
      if (stop.signal.aborted || !pending) return
      if (frame.contentDocument?.querySelector<HTMLElement>('[data-flow-ready]')?.dataset.flowReady !== id)
        return fail()
      const notify = () =>
        frame.dispatchEvent(new CustomEvent(ready, { detail: { id, channel, advance: run } }))
      // For a foreground checkpoint, the real product has already committed
      // its target. Uncover it before the next input, without waiting behind
      // unrelated browser tasks. Background preparation stays interruptible.
      if (!paused && retryReplay) flushSync(notify)
      else notify()
    }, fail)
    return true
  }
  frame.addEventListener(
    ready,
    async (e) => {
      const detail = (e as CustomEvent<{ channel: Channel; id: string; advance?: Advance }>).detail
      const doc = frame.contentDocument
      if (
        !pending ||
        !doc ||
        detail.id !== id ||
        doc.querySelector<HTMLElement>('[data-flow-ready]')?.dataset.flowReady !== id
      )
        return
      try {
        // A direct adapter promises a ready element. It does not need to
        // wait for unrelated animations elsewhere in the application.
        if (!retryReplay) {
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
        }
        if (stop.signal.aborted || !pending || frame.contentDocument !== doc) return
        inner = detail.channel
        advance = detail.advance
        if (proceed()) return
        if (paused) done()
        else attach(inner)
        pending = false
        window.clearTimeout(timeout)
      } catch {
        fail()
      }
    },
    { signal: stop.signal },
  )
  return {
    frame,
    compare,
    sync(visit: Visit, suspend: boolean) {
      const moved = visit.point && current?.point !== visit.point
      if (!current || (launch && moved)) {
        // A replay competes for the same thread as the next selection.
        // Let rapid picks settle. Normal entry and legacy frames start now.
        clearTimeout(launch)
        if (data.specs?.[id] && visit.point && mode() !== 'off') launch = window.setTimeout(start, 200)
        else start()
      }
      current = visit
      proceed()
      if (paused !== suspend) {
        paused = suspend
        if (paused) detach()
        else {
          owners.set(outer, frame)
          if (visit.point && mode() !== 'off') prepare(visit)
          else outer.emit(clear)
          if (inner) attach(inner)
        }
      } else if (moved && !paused) {
        prepare(visit)
        pick(visit.point)
      }
    },
    dispose() {
      const owned = active()
      clearTimeout(launch)
      stop.abort()
      clearTimeout(timeout)
      detach()
      if (owned) outer.emit(clear)
    },
  }
}
