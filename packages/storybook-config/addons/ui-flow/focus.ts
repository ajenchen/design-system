import { useLayoutEffect } from 'react'

// Replaying a click or a key does not change the browser's input modality.
// Preserve actual focus (dialogs, editing, subsequent Tab), and only change
// how the flow paints keyboard cues. A real Tab may start in the manager,
// canvas or the intermediate iframe before the prototype receives focus.
export function useFlowFocus() {
  useLayoutEffect(() => {
    const html = document.documentElement
    const scope = new AbortController()
    const options = { capture: true, signal: scope.signal }
    const frames = [document]
    try {
      for (let w: Window = window; w !== w.parent; w = w.parent) frames.push(w.parent.document)
    } catch {
      // The embedding site may be cross-origin.
    }
    // Removing an iframe may unload it without a React unmount. Do not
    // leave closures retaining old product documents on ancestor windows.
    window.addEventListener(
      'pagehide',
      (e) => {
        if (!e.persisted) scope.abort()
      },
      options,
    )
    const host = window.frameElement
    const viewport = host?.hasAttribute('data-uf-node') ? frames[1]?.defaultView?.frameElement : null
    const canvas = viewport?.ownerDocument.documentElement
    const inline = () => !!viewport?.closest('.uf-stage[data-expanded=false]')
    const indicate = (pointer: boolean) => {
      if (host && !host.isConnected) return scope.abort()
      // A keyboard gesture on the canvas must not light up the last
      // focused control in the non-interactive thumbnail under the cursor.
      html.toggleAttribute('data-uf-pointer', pointer || inline())
      // A shortcut from inside the prototype can return to a canvas control.
      canvas?.toggleAttribute('data-uf-pointer', pointer)
    }
    const onKey = (e: KeyboardEvent) => {
      if (
        !e.isTrusted ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        ['Shift', 'Control', 'Meta', 'Alt'].includes(e.key)
      )
        return
      indicate(false)
    }
    const onPointer = (e: PointerEvent) => {
      if (!e.isTrusted) return
      if (e.currentTarget === window) html.removeAttribute('data-uf-keyboard-demo')
      indicate(true)
    }
    if (new URLSearchParams(location.search).get('demoFocus') !== 'off') {
      html.toggleAttribute('data-uf-pointer', !canvas || inline() || canvas.hasAttribute('data-uf-pointer'))
      for (const doc of frames) {
        // Observe before shortcut handlers consume Shift+Escape.
        doc.defaultView?.addEventListener('keydown', onKey, options)
        doc.defaultView?.addEventListener('pointerdown', onPointer, options)
      }
    }
    return () => {
      scope.abort()
      html.removeAttribute('data-uf-pointer')
      html.removeAttribute('data-uf-keyboard-demo')
    }
  }, [])
}
