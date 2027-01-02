import { addons } from 'storybook/preview-api'
import { useLayoutEffect, useRef, useState } from 'react'
import type { InspectPayload, LayerCommand } from '../ds-devmode/constants'
import { sameBox } from '../ds-devmode/utils/dom-geometry.js'
import { recordedFrame, recordedPeer, recordedPick, createRecordedLayers } from './recorded'
import type { Box, MapData } from './scene'
import { forwardMapKey } from './gestures'

type Channel = ReturnType<typeof addons.getChannel>
type Mode = 'off' | 'live' | 'pin'
const event = (key: string) => 'ds-devmode/' + key
const toggle = event('toggle')
const clear = event('clear')
const ready = 'ui-flow:replayed'
export const replayFailed = 'ui-flow:failed'
export type Point = {
  x: number
  y: number
  deep: boolean
  nearest?: boolean
  /** A note names its element. Its box wins over whatever is at the center. */
  box?: Box
  repeatFrom?: { x: number; y: number }
}
export type Visit = {
  id: string
  area: HTMLImageElement
  point: Point
  repeated?: boolean
  hoverSource?: { text: string; x: number; y: number }
  origin: HTMLElement
  /** Every note on this screen, with a way to visit the element it is about. */
  notes?: { number: number; text: string; box: Box; read: () => void }[]
}

export const exitPreview = 'ui-flow:exit'
/** The reader went on outside the canvas. Their keys belong there, not to the screen they left. */
export const keepFocus = 'keep-focus'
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
    // Moving focus to the canvas or the inspector blurs the nested page. Menus
    // treat that as dismissal, and a form that validates on leaving a field
    // reports an error and reflows, although the reader never left the field.
    // Moves between two elements carry a relatedTarget and stay intact, and so
    // does every step of a replay that has not reached its screen yet.
    if (window.frameElement)
      for (const name of ['blur', 'focusout'])
        window.addEventListener(
          name,
          (e) => {
            if ((bus.last(toggle)?.[0] ?? 'off') === 'off' || (e as FocusEvent).relatedTarget) return
            if (e.target === window || document.querySelector('[data-flow-ready]')) e.stopImmediatePropagation()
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

export function openInspector() {
  const bus = addons.getChannel()
  if ((bus.last(toggle)?.[0] ?? 'off') === 'off') bus.emit(toggle, 'live')
}

export const actions = new WeakMap<Element, () => void>()
export function useCanvasMode(
  root: React.RefObject<HTMLElement | null>,
  open: (visit: Visit) => void,
  close: () => void,
) {
  const bus = addons.getChannel()
  // Only on or off. Pinning an element must not draw the canvas again.
  const [inspecting, set] = useState(() => (bus.last(toggle)?.[0] ?? 'off') !== 'off')
  useLayoutEffect(() => {
    const change = (mode: Mode) => set(mode !== 'off')
    bus.on(toggle, change)
    return () => {
      bus.off(toggle, change)
    }
  }, [bus])
  const release = useRef<PointerEvent | null>(null)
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
      const up = release.current
      if (e.type === 'pointerdown' || e.type === 'pointercancel' || e.type === 'click') release.current = null
      if (!(el instanceof Element) || !root.current?.contains(el)) return
      if (e instanceof PointerEvent && e.type === 'pointerup' && e.isPrimary && e.button === 0)
        release.current = e
      const picking = e.type === 'click' && el.closest<HTMLElement>('.uf-open')
      if (!picking && !inspecting) return
      e.stopPropagation()
      // Leave native activation, modifier clicks and middle clicks intact.
      if (el.closest('a.uf-play[href], .uf-card a[href]')) return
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
        // A click can truncate the fractional pointer position. At 5% zoom
        // that can move the pick by 20 design pixels relative to the lens.
        // Keep native click activation and refine only its own release.
        const hit =
          up &&
          up.target instanceof Element &&
          up.target.closest('.uf-open') === picking &&
          (!(e instanceof PointerEvent) || e.pointerId === up.pointerId) &&
          e.timeStamp >= up.timeStamp &&
          e.timeStamp - up.timeStamp < 600 &&
          Math.abs(up.clientX - e.clientX) < 1 &&
          Math.abs(up.clientY - e.clientY) < 1
            ? up
            : e
        const point = {
          x: e.detail ? (hit.clientX - box.left) / box.width : 0.5,
          y: e.detail ? (hit.clientY - box.top) / box.height : 0.5,
          deep: e.ctrlKey || e.metaKey || bus.last(event('pick-mode'))?.[0] === 'dom',
          nearest: !e.detail,
        }
        if (!inspecting) bus.emit(toggle, 'live')
        open({ id, area, point, origin: picking, repeated: e.detail > 1 })
        return
      }
      const action = el.closest('button, .uf-card')
      if (action) {
        if (!action.matches(':disabled')) actions.get(action)?.()
        return
      }
      if (el.closest('.uf-scroll')) close()
    }
    for (const name of [
      'pointerdown',
      'pointerup',
      'pointercancel',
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
  }, [bus, inspecting, open, close, root])
  return inspecting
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
  host: () => HTMLIFrameElement,
) {
  const outer = addons.getChannel()
  let layers: ReturnType<typeof createRecordedLayers> | undefined
  let liveState: InspectPayload['liveState'] = 'idle'
  let waiting = 0
  let snapshot: NonNullable<Awaited<ReturnType<typeof recordedFrame>>> | undefined
  let lastHit: InspectPayload | undefined
  let hover: Point | undefined
  let launch = 0
  let timeout = 0
  let inner: Channel | undefined
  let owner: number | undefined
  let current: Visit | undefined
  let forwarding = false
  let pending = false
  let sent: InspectPayload | undefined
  let handedOver = false
  const stop = new AbortController()
  const active = () => !stop.signal.aborted
  const subscriptions: Array<() => void> = []
  const liveListeners: Array<() => void> = []
  const listen = (channel: Channel, name: string, fn: (v: any) => void) => {
    channel.on(name, fn)
    const list = channel === outer ? subscriptions : liveListeners
    list.push(() => channel.off(name, fn))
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
  // The panel shows one layer, and the page has an inspector of its own for what lies
  // outside the canvas. It never hears that the pointer moved in here. Left with the layer
  // it last passed over, it pins that one too and sends it again at its next change.
  const letGo = () => outer.emit(event('let-go'))
  function status(message: string) {
    if (!active() || mode() === 'off') return
    letGo()
    outer.emit(event('reveal'), message)
  }
  const mode = (): Mode => outer.last(toggle)?.[0] ?? 'off'
  function setPage(next: Mode) {
    if (next === mode()) return
    // The pointer may have been outside again while this screen was loading.
    if (next === 'pin') letGo()
    relay(outer, toggle, next)
  }
  function restoreCanvasFocus() {
    // Dialogs and replayed keyboard steps can move focus into the read-only
    // thumbnail. Wait for replay to finish, and never override a later focus
    // change to the manager or another control.
    if (
      current?.origin.isConnected &&
      mode() !== 'off' &&
      document.hasFocus() &&
      document.activeElement === host() &&
      host().closest('.uf-stage[data-expanded=false]')
    )
      current.origin.focus({ preventScroll: true })
  }
  const unavailable = '無法載入這張畫面的規格。請重試，或按標題後方的按鈕開啟原型。'
  // Tell the panel which notes this screen has and which one is selected.
  function noted(info: InspectPayload): InspectPayload {
    if (!current?.notes?.length) return info
    const { point } = current
    const list = current.notes.map(({ number, text, box }) => ({ number, text, on: sameBox(box, info.rect) }))
    // Two notes can share one element. The one the reader chose comes first.
    const chosen = current.notes.findIndex(({ box }) => box === point.box)
    if (list[chosen]?.on) list.forEach((note, i) => (note.on = i === chosen))
    return { ...info, notes: list }
  }
  function publish() {
    if (!layers || !active() || mode() === 'off') return
    owner = layers.owner
    const info = noted({ ...layers.payload(lastHit), liveState })
    if (layers.preview && layers.preview.rect !== info.compareRect) info.previewRect = layers.preview.rect
    outline(info.rect)
    measure(info)
    outer.emit(event('inspect'), (sent = info))
  }
  function fallback(message: string) {
    // Failed replays must never intercept a later click on the image.
    cancelReplay()
    if (layers) {
      // A failed, explicitly requested live lookup cannot invalidate the
      // frame the reader is actually measuring. Keep it fully navigable.
      liveState = message === unavailable ? 'unavailable' : 'changed'
      publish()
    } else {
      status(message)
      done(message)
    }
  }
  function compare(point?: Point) {
    if (!active() || mode() !== 'pin') return
    if (!point && !hover) return
    if (point && outer.last(event('pick-mode'))?.[0] === 'dom') point = { ...point, deep: true }
    hover = point
    if (layers && snapshot) {
      const hit = point && recordedPeer(snapshot, layers.spec, point)
      if (lastHit === hit) return
      lastHit = hit
      publish()
    } else if (inner) inner.emit(event('compare-point'), point ?? null)
  }
  function prepare(visit: Visit) {
    if (mode() === 'off') return
    clearTimeout(waiting)
    if (layers || pending || launch) cancelReplay()
    owner = undefined
    layers = snapshot = lastHit = hover = undefined
    liveState = 'idle'
    measure()
    outline()
    status('正在讀取元件規格…')
    if (inner) {
      // After an explicit handoff, the visible surface is the live DOM.
      pick(visit.point)
      return
    }
    done('loading')
    const task = recordedFrame(story, id, data)
    if (!task) return start()
    // A stalled asset must not block the only remaining way to inspect.
    // Once fallback starts, a late response can't replace the new surface.
    waiting = window.setTimeout(start, 1500)
    task.then((record) => {
      if (!waiting || !active() || current !== visit || mode() === 'off') return
      clearTimeout(waiting)
      waiting = 0
      const spec = record && recordedPick(record, visit.point)
      if (!record || !spec) return start()
      setPage('pin')
      snapshot = record
      layers = createRecordedLayers(record, spec)
      lastHit = hover && recordedPeer(record, spec, hover)
      publish()
    })
  }
  function layer(command: LayerCommand) {
    if (!layers) {
      if (inner) relay(inner, event('layer'), command)
      return
    }
    if (command.owner !== layers.owner) return
    if (!layers.command(command)) {
      if (command.action === 'back') frame.dispatchEvent(new CustomEvent(exitPreview))
      return
    }
    if (command.owner !== layers.owner) {
      cancelReplay()
      liveState = 'idle'
      lastHit = hover = undefined
    }
    publish()
  }
  // The map doesn't forward passive hover into the prototype. Releasing
  // the pin in the mode menu must release its guides and actions as well.
  listen(outer, toggle, (value: Mode) => {
    if (!forwarding && value === 'live' && owner !== undefined && active())
      frame.dispatchEvent(new CustomEvent(exitPreview))
  })
  // The other way round: a layer pinned outside the canvas takes the panel from this one.
  listen(outer, event('inspect'), (info: InspectPayload) => {
    if (info === sent || mode() !== 'pin') return
    handedOver = true
    frame.dispatchEvent(new CustomEvent(exitPreview, { detail: keepFocus }))
  })
  listen(outer, event('layer'), layer)
  listen(outer, event('note'), (number: number) => {
    if (mode() !== 'off') current?.notes?.find((note) => note.number === number)?.read()
  })
  listen(outer, event('request-live'), (key: number) => {
    if (!layers || key !== layers.owner || mode() !== 'pin' || liveState === 'loading') return
    liveState = 'loading'
    publish()
    start()
  })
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
      const target = layers?.point(point) ?? point
      inner.emit(event('pick-point'), {
        ...target,
        expectedName: layers?.spec.recorded,
      })
      const doc = frame.contentDocument
      // Native smooth scrolling can outlast fonts and CSS transitions.
      // Keep the recorded answer visible and recheck *only* mismatches.
      // Never promote the transient layer under the pointer, or a stale pick.
      if (layers && doc && attempt < 3) {
        relay(inner, clear)
        settle = window.setTimeout(
          () => {
            if (current?.point === point && frame.contentDocument === doc && layers) {
              pick(point, attempt + 1)
              if (!layers && hover) compare(hover)
            }
          },
          80 * (attempt + 1),
        )
        return
      }
      if (layers || !doc) throw Error('No selection')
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
      fallback('無法選取這個位置。請點選其他元素，或重試。')
    }
  }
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
        owner === undefined ||
        mode() !== 'pin' ||
        (!layers && inner?.last(toggle)?.[0] !== 'pin') ||
        (e.target !== current.origin && e.target !== current.area.closest('.uf-scroll')) ||
        !current.area.closest('.uf-app')?.querySelector('.uf-stage[data-expanded=false]')
      )
        return
      e.preventDefault()
      e.stopPropagation()
      if (labels) {
        if (e.repeat) return
        if (layers) {
          layers.toggleLabels()
          publish()
        } else if (inner) relay(inner, event('toggle-labels'), owner)
      } else layer({ owner, action: 'navigate', key: e.key })
    },
    { capture: true, signal: stop.signal },
  )
  function attach(channel: Channel) {
    if (!active()) return
    for (const key of ['pick-mode', 'select-ancestor', 'force-state', 'hotmap-highlight', 'hotmap-clear']) {
      const name = event(key)
      const forward = (v: unknown) => {
        if (!layers) relay(channel, name, v)
      }
      outer.on(name, forward)
      liveListeners.push(() => outer.off(name, forward))
    }
    const forwardMode = (v: Mode) => {
      if (!layers && !forwarding && v !== channel.last(toggle)?.[0]) relay(channel, toggle, v)
    }
    outer.on(toggle, forwardMode)
    liveListeners.push(() => outer.off(toggle, forwardMode))
    listen(channel, toggle, (v: Mode) => {
      if (!layers && !forwarding) setPage(v)
    })
    // Layer navigation can reply synchronously while relay is still running.
    listen(channel, event('inspect'), (payload: InspectPayload) => {
      if (!active() || mode() === 'off') return
      if (layers) {
        // A hover-only action or a changed replay must not silently replace
        // the user's selection with the container behind it.
        const { tag, rect } = layers.spec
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
        layers = undefined
        snapshot = lastHit = undefined
      }
      owner = payload.layers?.path.at(-1)?.key
      measure(payload)
      outer.emit(event('inspect'), (sent = noted(payload)))
    })
    listen(channel, event('reveal'), () => {
      if (!layers && active()) outer.emit(event('reveal'))
    })
    listen(channel, clear, () => {
      if (layers) return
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
  function cancelReplay() {
    clearTimeout(launch)
    clearTimeout(settle)
    clearTimeout(timeout)
    launch = 0
    pending = false
    for (const unsubscribe of liveListeners.splice(0)) unsubscribe()
    inner?.emit(toggle, 'off')
    inner = undefined
    frame.remove()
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
    if (!active() || mode() === 'off') return
    waiting = 0
    const pane = current?.area.closest<HTMLElement>('.uf-scroll')
    if (layers && (pane?.dataset.animating || pane?.dataset.moving)) {
      launch = window.setTimeout(start, 80)
      return
    }
    launch = 0
    pending = true
    if (!layers) status('正在開啟原型，讀取元件規格…')
    frame.src = url
    // Only allocate the nested browsing context when replay really starts.
    // Rapid picks can now be answered without initializing a blank document.
    host().contentDocument!.body.append(frame)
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
        if (frame.contentDocument === doc) fail()
      }
    },
    { signal: stop.signal },
  )
  return {
    frame,
    compare,
    sync(visit: Visit) {
      if (current?.point === visit.point) return
      // The browser counts clicks on the whole image. At overview scale
      // two taps on distinct components can be just a few pixels apart.
      // Only drill down after confirming both hits have the same host.
      if (visit.repeated && current?.area === visit.area) {
        const { x, y } = current.point
        current = { ...visit, point: { ...visit.point, repeatFrom: { x, y } } }
      } else current = visit
      // A legacy image has a single source of truth. Reuse the loading
      // document and let attach() resolve only the latest tap.
      if (pending && !layers && !data.specs?.[id]) return
      prepare(current)
    },
    dispose() {
      stop.abort()
      clearTimeout(waiting)
      for (const unsubscribe of subscriptions.splice(0)) unsubscribe()
      cancelReplay()
      if (handedOver) return
      outer.emit(clear)
      // A released pin leaves Dev Mode on, without the old slot's payload.
      if (mode() === 'pin') outer.emit(toggle, 'live')
    },
  }
}
