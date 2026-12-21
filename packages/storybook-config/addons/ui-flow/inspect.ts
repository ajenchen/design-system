import { addons } from 'storybook/preview-api'
import { useLayoutEffect, useState } from 'react'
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
  point: Point
  hoverSource?: { text: string; x: number; y: number }
  origin: HTMLElement
}

export const exitPreview = 'ui-flow:exit'
function exitShortcut(e: KeyboardEvent) {
  // Programmatic Escape may be a step of the product's replay.
  if (
    !e.isTrusted ||
    e.key !== 'Escape' ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.isComposing ||
    e.defaultPrevented
  )
    return false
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
  close: () => void,
) {
  const bus = addons.getChannel()
  const [mode, set] = useState<Mode>(() => bus.last(toggle)?.[0] ?? 'off')
  useLayoutEffect(() => {
    bus.on(toggle, set)
    return () => {
      bus.off(toggle, set)
    }
  }, [bus])
  // The preview inspector listens on document. Handle the canvas first,
  // after the gesture guard has suppressed clicks at the end of a drag.
  useLayoutEffect(() => {
    const scope = new AbortController()
    const options = { capture: true, signal: scope.signal }
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && root.current?.querySelector('.uf-stage') && exitShortcut(e)) close()
      },
      options,
    )
    const capture = (e: Event) => {
      const el = e.target
      if (!(el instanceof Element) || !root.current?.contains(el)) return
      const picking = e.type === 'click' && el.closest<HTMLElement>('.uf-open')
      if (!picking && mode === 'off') return
      e.stopPropagation()
      // Leave native activation, modifier clicks and middle clicks intact.
      if (el.closest('a.uf-play[href]')) return
      if (e.type === 'auxclick') e.preventDefault()
      if (e.type !== 'click' || !(e instanceof MouseEvent) || e.defaultPrevented) return
      e.preventDefault()
      if (picking) {
        const area = picking.querySelector('img')
        const id = picking.closest<HTMLElement>('[data-step]')?.dataset.step
        if (!area || !id || picking.matches(':disabled')) return
        // Freeze the normalized position before opening the inspector panel.
        // The new panel can resize the canvas and move the original target.
        const box = area.getBoundingClientRect()
        if (!box.width || !box.height) return
        const point = {
          x: e.detail ? (e.clientX - box.left) / box.width : 0.5,
          y: e.detail ? (e.clientY - box.top) / box.height : 0.5,
          deep: e.ctrlKey || e.metaKey || e.detail > 1 || bus.last(event('pick-mode'))?.[0] === 'dom',
        }
        if (mode === 'off') bus.emit(toggle, 'live')
        open({ id, area, point, origin: picking })
        return
      }
      const action = el.closest('button')
      if (action) {
        if (!action.disabled) actions.get(action)?.()
        return
      }
      if (el.closest('.uf-scroll')) close()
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
      window.addEventListener(name, capture, options)
    return () => scope.abort()
  }, [bus, mode, open, close, root])
  return mode
}

export function connectFrame(
  frame: HTMLIFrameElement,
  id: string,
  done: (error?: string) => void,
  story: string,
  data: MapData,
  outline: (rect?: InspectPayload['rect']) => void,
  url: string,
  measure: (spec?: InspectPayload) => void,
) {
  const outer = addons.getChannel()
  const viewport = frame.ownerDocument.defaultView?.frameElement
  let recorded: InspectPayload | undefined
  let snapshot: NonNullable<Awaited<ReturnType<typeof recordedFrame>>> | undefined
  let lastHit: InspectPayload | undefined
  let hover: Point | undefined
  let launch = 0
  let timeout = 0
  let inner: Channel | undefined
  let owner: number | undefined
  let current: Visit | undefined
  let forwarding = false
  let pending = true
  const stop = new AbortController()
  const active = () => !stop.signal.aborted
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
  function restoreCanvasFocus() {
    // Dialogs and replayed keyboard steps can move focus into the read-only
    // thumbnail. Wait for replay to finish, and never override a later focus
    // change to the manager or another control.
    if (
      current?.origin.isConnected &&
      mode() !== 'off' &&
      document.hasFocus() &&
      document.activeElement === viewport &&
      viewport?.closest('.uf-stage[data-expanded=false]')
    )
      current.origin.focus({ preventScroll: true })
  }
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
    owner = undefined
    const previous = snapshot
    snapshot = lastHit = hover = undefined
    measure()
    recorded = undefined
    outline()
    status(!pending && !inner ? unavailable : '正在讀取元件規格…')
    const point = visit.point
    if (mode() === 'off') return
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
  let settle = 0
  function pick(point: Point, attempt = 0) {
    clearTimeout(settle)
    if (!inner || !active() || mode() === 'off') return
    relay(inner, clear)
    relay(inner, toggle, 'live')
    const pickMode = outer.last(event('pick-mode'))?.[0]
    if (pickMode) inner.emit(event('pick-mode'), pickMode)
    try {
      if (!inner.listenerCount(event('pick-point'))) throw Error('Dev Mode unavailable')
      inner.emit(event('pick-point'), {
        ...point,
        expectedName: recorded?.recorded,
      })
      const doc = frame.contentDocument
      // Native smooth scrolling can outlast fonts and CSS transitions.
      // Keep the recorded answer visible and recheck *only* mismatches.
      // Never promote the transient layer under the pointer, or a stale pick.
      if (recorded && doc && attempt < 3) {
        relay(inner, clear)
        settle = window.setTimeout(
          () => {
            if (current?.point === point && frame.contentDocument === doc && recorded) {
              pick(point, attempt + 1)
              if (!recorded && hover) compare(hover)
            }
          },
          80 * (attempt + 1),
        )
        return
      }
      if (recorded || !doc) throw Error('No selection')
      if (!doc.querySelector('[data-ds-selection]')) {
        // A sparse story may leave part of its viewport empty. Clicking the
        // page background should act like clicking the space around the card.
        const hit = doc.elementFromPoint(point.x * frame.clientWidth, point.y * frame.clientHeight)
        if (hit === doc.body || hit === doc.documentElement || hit?.id === 'storybook-root') {
          frame.dispatchEvent(new CustomEvent(exitPreview))
          return
        }
        throw Error('No selection')
      }
      done()
    } catch {
      relay(inner, clear)
      fallback(recorded ? '原型與取景不符，保留取景規格。' : '無法選取這個位置。請點選其他元素，或重試。')
    }
  }
  function attach(channel: Channel) {
    if (!active()) return
    // Keep focus on the canvas. Send an inspector command, never a keyboard
    // event to the prototype (which may still have a focused form or menu).
    window.addEventListener(
      'keydown',
      (e) => {
        const labels = e.key === 'h' || e.key === 'H'
        if (
          (!labels && !/^Arrow(Up|Down|Left|Right)$/.test(e.key)) ||
          !e.isTrusted ||
          e.defaultPrevented ||
          e.isComposing ||
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          !current ||
          pending ||
          recorded ||
          owner === undefined ||
          mode() !== 'pin' ||
          channel.last(toggle)?.[0] !== 'pin' ||
          (e.target !== current.origin && e.target !== current.area.closest('.uf-scroll')) ||
          !viewport?.closest('.uf-stage[data-expanded=false][data-ready=true]')
        )
          return
        e.preventDefault()
        e.stopPropagation()
        if (labels) {
          if (!e.repeat) relay(channel, event('toggle-labels'), owner)
        } else relay(channel, event('layer'), { owner, action: 'navigate', key: e.key })
      },
      { capture: true, signal: stop.signal },
    )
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
      owner = payload.layers?.path.at(-1)?.key
      measure(payload)
      outer.emit(event('inspect'), payload)
    })
    listen(channel, event('reveal'), () => {
      if (active()) outer.emit(event('reveal'))
    })
    listen(channel, clear, () => {
      owner = undefined
      if (active() && !forwarding) {
        measure()
        outer.emit(clear)
      }
    })
    if (mode() !== 'off' && current) {
      if (current.hoverSource) channel.emit(event('hover-source'), current.hoverSource)
      pick(current.point)
      if (hover) compare(hover)
    } else done()
  }
  function detach() {
    for (const unsubscribe of subscriptions.splice(0)) unsubscribe()
    inner?.emit(toggle, 'off')
  }
  const fail = () => {
    if (!stop.signal.aborted && pending) {
      pending = false
      fallback(unavailable)
      restoreCanvasFocus()
    }
  }
  function start() {
    // The recorded spec and guides already work. Starting Storybook here
    // would mount a second application on the same thread as the gesture.
    // Recheck only while this pick is current. A reflow can cancel a
    // gesture without emitting viewend, so don't rely on an event alone.
    const pane = current?.area.closest<HTMLElement>('.uf-scroll')
    if (recorded && (pane?.dataset.animating || pane?.dataset.moving)) {
      launch = window.setTimeout(start, 80)
      return
    }
    launch = 0
    frame.src = url
    // Only allocate the nested browsing context when replay really starts.
    // Rapid picks can now be answered without initializing a blank document.
    frame.ownerDocument.body.append(frame)
    timeout = window.setTimeout(fail, 18000)
  }
  frame.addEventListener(replayFailed, fail, { signal: stop.signal })
  // A missing preview page should fail immediately.
  frame.addEventListener(
    'load',
    () => {
      const doc = frame.contentDocument
      if (!doc || (doc.URL !== 'about:blank' && !doc.getElementById('storybook-root'))) fail()
    },
    { signal: stop.signal },
  )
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
        restoreCanvasFocus()
      } catch {
        fail()
      }
    },
    { signal: stop.signal },
  )
  return {
    frame,
    compare,
    sync(visit: Visit) {
      const moved = current?.point !== visit.point
      if (!current || (launch && moved)) {
        // A replay competes for the same thread as the next selection.
        // Let rapid picks settle. Normal entry and legacy frames start now.
        clearTimeout(launch)
        if (data.specs?.[id] && mode() !== 'off') launch = window.setTimeout(start, 200)
        else start()
      }
      current = visit
      if (moved) {
        prepare(visit)
        pick(visit.point)
      }
    },
    dispose() {
      clearTimeout(settle)
      clearTimeout(launch)
      stop.abort()
      clearTimeout(timeout)
      detach()
      outer.emit(clear)
      // A released pin leaves Dev Mode on, without the old slot's payload.
      if (mode() === 'pin') outer.emit(toggle, 'live')
    },
  }
}
